import { useRef, useState } from "react"
import { S3Folder } from "@/services/allServices"
import { createPrompt, updatePrompt } from "@/services/promptServices"
import type { Prompt } from "@/types/prompt"
import type { S3File } from "@/types/s3"
import { fetchEventSource } from "@microsoft/fetch-event-source"
import { FocusScope } from "@radix-ui/react-focus-scope"
import * as Sentry from "@sentry/react-router"
import { IconInfoCircle, IconLoader2 } from "@tabler/icons-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import Dropzone from "react-dropzone"
import { useNavigate } from "react-router"

import KnowledgeBaseSelector from "@/components/file-manager/knowledge-base-selector"
import { Button } from "@/components/ui/button"
import { validatePdf } from "@/lib/fileUtils"
import { createClient } from "@/lib/supabase/client"
import { Checkbox } from "../ui/checkbox"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Textarea } from "../ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

type Props = {
  onClose: () => void
  prompt: Partial<Prompt>
}

const STYLE_FILTER = {
  FORMATTING: "Formatting",
  WRITING_STYLE: "Writing Style",
}

export default function Prompt({
  prompt: { id, type, style_prompt_document, title: defaultTitle, content, is_context, style_prompt_type },
  onClose,
}: Props) {
  const [title, setTitle] = useState(defaultTitle ?? "")
  const [prompt, setPrompt] = useState(content ?? "")
  const queryClient = useQueryClient()
  const [error, setError] = useState<string>()
  const [isLoading, setIsLoading] = useState(false)
  const [file, setFile] = useState<File>()
  const [kbFile, setKbFile] = useState<S3File>()
  const [showKbSelector, setShowKbSelector] = useState(false)
  const [stylePromptType, setStylePromptType] = useState(
    style_prompt_type ?? [STYLE_FILTER.FORMATTING, STYLE_FILTER.WRITING_STYLE],
  )
  const navigate = useNavigate()
  const controller = useRef(new AbortController())

  const { mutate, isPending } = useMutation({
    async mutationFn(prompt: FormData) {
      const id = prompt.get("id")?.toString()
      return id ? updatePrompt(id!, prompt) : createPrompt(prompt)
    },
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: ["prompts", { sort: "updated", order: "desc" }] })
      onClose()
    },
  })

  async function extractPrompt(file: File | S3File | string | null | undefined, type: string[]) {
    if (!file || !type.length) return

    setIsLoading(true)
    setPrompt("")
    setError(undefined)
    const supabase = createClient()
    const session = await supabase.auth.getSession()
    if (!session.data.session) {
      return navigate("/signin")
    }
    const url = new URL(`${import.meta.env.VITE_API_URL}/prompt/extract`)
    url.searchParams.set("prompt_type", type.join(","))
    let filename: string | undefined

    if (typeof file === "object" && "documentId" in file) {
      // It's an S3File object - use path as file reference
      filename = (file as S3File).path
      const ext = filename.split(".").at(-1)
      file = `${S3Folder.DOCUMENTS}/${(file as S3File).documentId}.${ext}`
    }

    const formData = new FormData()
    formData.set("file", file)
    await fetchEventSource(url.toString(), {
      method: "POST",
      body: formData,
      openWhenHidden: true,
      headers: {
        Authorization: `Bearer ${session.data.session.access_token}`,
      },
      async onopen(response) {
        if (controller.current.signal.aborted) {
          throw Error("Aborted")
        }

        const contentType = response.headers.get("content-type")
        if (response.ok && !contentType?.startsWith("text/event-stream")) {
          throw new Error(`Expected content-type to be text/event-stream, Actual: ${contentType}`)
        }

        if (!response.ok) {
          // Parse error details from response if available
          setFile(undefined)
          setKbFile(undefined)
          setIsLoading(false)

          const error: string = (await response.json()).detail
          setError(error ?? "There was an error while extracting prompt. Please try again with another document.")
          controller.current.abort()
        }
      },
      onmessage(message) {
        if (message.event === "delta") {
          const parsed = JSON.parse(message.data)
          setPrompt((prompt) => prompt + parsed.delta)
        }
      },
      onerror(err) {
        Sentry.captureException(err)
        setFile(undefined)
        setKbFile(undefined)
        setIsLoading(false)
        setError("There was an error while extracting prompt. Please try again with another document.")
        throw err
      },
      onclose() {
        setIsLoading(false)
      },
      signal: controller.current.signal,
    })
  }

  function updateStyle(value: string, checked: boolean) {
    if (checked) {
      if (!stylePromptType.includes(value)) {
        return stylePromptType.concat([value])
      }
    } else {
      return stylePromptType.filter((val) => val !== value)
    }
    return stylePromptType
  }

  return (
    <Dropzone
      disabled={isLoading || type !== "style"}
      noClick
      accept={{
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
        "application/pdf": [".pdf"],
      }}
      onDrop={async (acceptedFiles) => {
        const acceptedFile = acceptedFiles.at(0)
        if (acceptedFile) {
          let newState = stylePromptType
          if (acceptedFile.name.endsWith(".pdf")) {
            if (await validatePdf(acceptedFile)) {
              setError("File is too large in size or has too many pages to process. Please try with different file.")
              return
            }

            newState = [STYLE_FILTER.WRITING_STYLE]
            setStylePromptType([STYLE_FILTER.WRITING_STYLE])
          }
          setPrompt("")
          setFile(acceptedFile)
          setKbFile(undefined)
          controller.current.abort()
          controller.current = new AbortController()
          extractPrompt(acceptedFile, newState)
        }
      }}>
      {({ getRootProps, getInputProps, open }) => (
        <section className="flex flex-col flex-1 gap-6" {...getRootProps()}>
          <form
            id="prompt-form"
            className="contents"
            onSubmit={(e) => {
              e.preventDefault()
              const formData = new FormData(e.currentTarget)

              // If using KB file, set file parameter to KB path
              if (kbFile) {
                const filename = kbFile.path.split("/").at(-1)!
                const ext = filename.split(".").at(-1)
                const file = `${S3Folder.DOCUMENTS}/${kbFile.documentId}.${ext}`
                formData.set("file", file)
                formData.set("filename", filename)
              }

              mutate(formData)
            }}>
            {id && <input type="hidden" name="id" value={id} />}
            <input type="hidden" name="type" value={type} />
            <input {...getInputProps({ name: "file" })} />
            {(kbFile || type === "style") && <input type="hidden" name="filename" value={kbFile?.name || ""} />}
            <div className="flex items-center gap-2">
              <Input
                data-testid="prompt-name-input"
                name="title"
                value={title}
                onChange={(e) => setTitle(e.currentTarget.value)}
                placeholder="Prompt Name"
              />
              <Tooltip delayDuration={0}>
                <label htmlFor="is_context" className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    name="is_context"
                    id="is_context"
                    className="data-[state=checked]:bg-primary"
                    defaultChecked={is_context}
                  />
                  <span className="text-sm select-none">Context</span>
                  <TooltipTrigger asChild>
                    <IconInfoCircle className="h-4 w-4 text-muted-foreground cursor-default" />
                  </TooltipTrigger>
                </label>
                <TooltipContent>
                  <p>Applies the prompt to every message</p>
                </TooltipContent>
              </Tooltip>
            </div>
            {type === "style" && (
              <>
                <div className="flex items-center gap-2 text-sm">
                  Document:
                  {file || kbFile || style_prompt_document ? (
                    <>
                      <span className="overflow-hidden text-nowrap text-ellipsis max-w-[35ch]">
                        {file?.name || kbFile?.name || style_prompt_document?.split("/").at(-1)}
                      </span>
                      <Popover>
                        <PopoverTrigger className="underline">Change</PopoverTrigger>
                        <PopoverContent className="flex flex-col gap-1 max-w-min p-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-sm h-min font-normal px-2 justify-start"
                            onClick={open}>
                            From Computer
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-sm h-min font-normal px-2 justify-start"
                            onClick={() => setShowKbSelector(true)}>
                            From Documents
                          </Button>
                        </PopoverContent>
                      </Popover>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="underline text-sm h-min font-normal p-0 justify-start"
                        onClick={open}>
                        From Computer
                      </Button>
                      or
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="underline text-sm h-min font-normal p-0 justify-start"
                        onClick={() => setShowKbSelector(true)}>
                        {file || kbFile || style_prompt_document ? "Change" : "From Documents"}
                      </Button>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm">
                  Extract:
                  <label htmlFor="formatting" className="flex items-center gap-2 has-[input:disabled]:opacity-50">
                    <Checkbox
                      id="formatting"
                      name="style_prompt_type"
                      value={STYLE_FILTER.FORMATTING}
                      className="data-[state=checked]:bg-primary"
                      checked={stylePromptType.includes(STYLE_FILTER.FORMATTING)}
                      disabled={(file?.name || kbFile?.name || style_prompt_document)?.endsWith(".pdf")}
                      onCheckedChange={(state) => {
                        let newState = updateStyle(STYLE_FILTER.FORMATTING, state as boolean)
                        setStylePromptType(newState)
                        controller.current.abort()
                        controller.current = new AbortController()
                        extractPrompt(file || kbFile || style_prompt_document, newState)
                      }}
                    />
                    Formatting
                  </label>
                  <label htmlFor="writing_style" className="flex items-center gap-2">
                    <Checkbox
                      id="writing_style"
                      name="style_prompt_type"
                      value={STYLE_FILTER.WRITING_STYLE}
                      className="data-[state=checked]:bg-primary"
                      checked={stylePromptType.includes(STYLE_FILTER.WRITING_STYLE)}
                      onCheckedChange={(state) => {
                        let newState = updateStyle(STYLE_FILTER.WRITING_STYLE, state as boolean)
                        setStylePromptType(newState)
                        controller.current.abort()
                        controller.current = new AbortController()
                        extractPrompt(file || kbFile || style_prompt_document, newState)
                      }}
                    />
                    Writing Style
                  </label>
                </div>
              </>
            )}
            <div className="relative flex-1">
              <Textarea
                name="content"
                className="h-full resize-none"
                value={prompt}
                onChange={(e) => setPrompt(e.currentTarget.value)}
                readOnly={isLoading}
                placeholder={
                  isLoading
                    ? `Extracting ${new Intl.ListFormat("en").format(stylePromptType)} from ${file?.name ?? kbFile?.name ?? style_prompt_document?.split("/").at(-1)}`
                    : "Prompt"
                }
              />
              {isLoading && <IconLoader2 className="animate-spin absolute bottom-0 right-0 m-2 text-primary" />}
            </div>
            {error && <small className="text-red-600 -my-4">{error}</small>}
          </form>
          <footer className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose()
                controller.current.abort()
              }}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="prompt-form"
              variant="primary"
              size="sm"
              disabled={!title || !prompt || isLoading || isPending}>
              {isPending && <IconLoader2 className="animate-spin" />}
              Save
            </Button>
          </footer>
          <FocusScope>
            <KnowledgeBaseSelector
              open={showKbSelector}
              onOpenChange={setShowKbSelector}
              convertDocx={true}
              selectionMode="files"
              accept={["pdf", "tc"]}
              onPick={(items) => {
                const selectedItem = items[0]
                if (selectedItem) {
                  // Convert SelectedItem to S3File-like object for compatibility
                  const selectedFile = {
                    documentId: selectedItem.documentId,
                    name: selectedItem.name,
                    path: selectedItem.path,
                  } as S3File
                  let newState = stylePromptType
                  if (selectedItem.name.endsWith(".pdf")) {
                    newState = [STYLE_FILTER.WRITING_STYLE]
                    setStylePromptType([STYLE_FILTER.WRITING_STYLE])
                  }
                  setKbFile(selectedFile)
                  setFile(undefined)
                  controller.current.abort()
                  controller.current = new AbortController()
                  extractPrompt(selectedFile, newState)
                }
                setShowKbSelector(false)
              }}
            />
          </FocusScope>
        </section>
      )}
    </Dropzone>
  )
}
