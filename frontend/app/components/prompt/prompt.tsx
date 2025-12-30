import { useRef, useState } from "react"
import { createPrompt, updatePrompt } from "@/services/promptServices"
import type { Prompt } from "@/types/prompt"
import { fetchEventSource } from "@microsoft/fetch-event-source"
import * as Sentry from "@sentry/react-router"
import { IconInfoCircle, IconLoader2 } from "@tabler/icons-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import Dropzone from "react-dropzone"
import { useNavigate } from "react-router"

import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { Checkbox } from "../ui/checkbox"
import { Input } from "../ui/input"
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
  prompt: { id, type, file_ref, title: defaultTitle, content, is_context, style_filter },
  onClose,
}: Props) {
  const [title, setTitle] = useState(defaultTitle ?? "")
  const [prompt, setPrompt] = useState(content ?? "")
  const queryClient = useQueryClient()
  const [error, setError] = useState<string>()
  const [isLoading, setIsLoading] = useState(false)
  const [file, setFile] = useState<File>()
  const [styleFilter, setStyleFilter] = useState(style_filter ?? [STYLE_FILTER.FORMATTING, STYLE_FILTER.WRITING_STYLE])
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

  async function extractPrompt(file: File | string | null | undefined, type: string[]) {
    if (!file || !type.length) return

    setIsLoading(true)
    setPrompt("")
    const supabase = createClient()
    const session = await supabase.auth.getSession()
    if (!session.data.session) {
      return navigate("/signin")
    }
    const url = new URL(`${import.meta.env.VITE_API_URL}/prompt/extract`)
    url.searchParams.set("prompt_type", type.join(","))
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
          setIsLoading(false)
          setError("There was an error while extracting prompt. Please try again with another document.")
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
      if (!styleFilter.includes(value)) {
        return styleFilter.concat([value])
      }
    } else {
      return styleFilter.filter((val) => val !== value)
    }
    return styleFilter
  }

  return (
    <Dropzone
      disabled={isLoading || type !== "style"}
      noClick
      accept={{
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      }}
      onDrop={(acceptedFiles) => {
        const acceptedFile = acceptedFiles.at(0)
        if (acceptedFile) {
          setPrompt("")
          setFile(acceptedFile)
          controller.current.abort()
          controller.current = new AbortController()
          extractPrompt(acceptedFile, styleFilter)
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
              mutate(formData)
            }}>
            {id && <input type="hidden" name="id" value={id} />}
            <input type="hidden" name="type" value={type} />
            <input {...getInputProps({ name: "file" })} />
            <div className="flex items-center gap-2">
              <Input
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
                  {(file || file_ref) && (
                    <span className="overflow-hidden text-nowrap text-ellipsis max-w-[35ch]">
                      {file?.name || file_ref?.split("/").at(-1)}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="underline text-sm h-min font-normal p-0 justify-start"
                    onClick={open}>
                    {file || file_ref ? "Change" : "From Computer"}
                  </Button>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  Style guide filters:
                  <label htmlFor="formatting" className="flex items-center gap-2">
                    <Checkbox
                      id="formatting"
                      name="style_filter"
                      value={STYLE_FILTER.FORMATTING}
                      className="data-[state=checked]:bg-primary"
                      checked={styleFilter.includes(STYLE_FILTER.FORMATTING)}
                      onCheckedChange={(state) => {
                        let newState = updateStyle(STYLE_FILTER.FORMATTING, state as boolean)
                        setStyleFilter(newState)
                        extractPrompt(file || file_ref, newState)
                      }}
                    />
                    Formatting
                  </label>
                  <label htmlFor="writing_style" className="flex items-center gap-2">
                    <Checkbox
                      id="writing_style"
                      name="style_filter"
                      value={STYLE_FILTER.WRITING_STYLE}
                      className="data-[state=checked]:bg-primary"
                      checked={styleFilter.includes(STYLE_FILTER.WRITING_STYLE)}
                      onCheckedChange={(state) => {
                        let newState = updateStyle(STYLE_FILTER.WRITING_STYLE, state as boolean)
                        setStyleFilter(newState)
                        extractPrompt(file || file_ref, newState)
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
                    ? `Extracting ${new Intl.ListFormat("en").format(styleFilter)} from ${file?.name ?? file_ref?.split("/").at(-1)}`
                    : "Prompt"
                }
              />
              {isLoading && <IconLoader2 className="animate-spin absolute bottom-0 right-0 m-2 text-primary" />}
            </div>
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
        </section>
      )}
    </Dropzone>
  )
}
