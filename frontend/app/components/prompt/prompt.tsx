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
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Textarea } from "../ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

type Props = {
  onClose: () => void
  prompt: Partial<Prompt>
}

export default function Prompt({ prompt: { id, type, title, content, is_context }, onClose }: Props) {
  const [prompt, setPrompt] = useState(content ?? "")
  const queryClient = useQueryClient()
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(false)
  const [file, setFile] = useState<File>()
  const navigate = useNavigate()
  const controller = useRef(new AbortController())

  const { mutate, isPending } = useMutation({
    async mutationFn(prompt: Partial<Prompt>) {
      return prompt.id ? updatePrompt(prompt.id!, prompt) : createPrompt(prompt as Prompt)
    },
    onSuccess(data) {
      queryClient.setQueryData(["prompts", { sort: "updated", order: "desc" }], (old: Prompt[] = []) =>
        data.id ? old.map((d) => (d.id === data.id ? data : d)) : old.concat([data]),
      )
      onClose()
    },
  })

  async function extractPrompt(type: "format" | "structure" | "writing_style") {
    if (!file) return

    setLoading(true)
    const supabase = createClient()
    const session = await supabase.auth.getSession()
    if (!session.data.session) {
      return navigate("/signin")
    }
    const url = new URL(`${import.meta.env.VITE_API_URL}/prompt/extract`)
    url.searchParams.set("prompt_type", type)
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
          setLoading(false)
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
        setLoading(false)
        setError("There was an error while extracting prompt. Please try again with another document.")
        throw err
      },
      onclose() {
        setLoading(false)
      },
      signal: controller.current.signal,
    })
  }

  return (
    <section className="flex flex-col flex-1 gap-4">
      <form
        id="prompt-form"
        className="contents"
        onSubmit={(e) => {
          e.preventDefault()
          const body: Record<string, any> = Object.fromEntries(new FormData(e.currentTarget).entries())
          body.is_context = Boolean(body.is_context)
          mutate(body)
        }}>
        {id && <input type="hidden" name="id" value={id} />}
        <div className="flex items-center gap-2">
          <Input name="title" defaultValue={title} placeholder="Prompt Name" />
          <Tooltip delayDuration={0}>
            <label htmlFor="is_context" className="flex items-center gap-2 cursor-pointer">
              <TooltipTrigger asChild>
                <IconInfoCircle className="h-4 w-4 text-muted-foreground cursor-default" />
              </TooltipTrigger>
              <span className="text-sm select-none">Context</span>
              <Checkbox
                name="is_context"
                id="is_context"
                className="data-[state=checked]:bg-primary"
                defaultChecked={is_context}
              />
            </label>
            <TooltipContent>
              <p>Applies the prompt to every message</p>
            </TooltipContent>
          </Tooltip>
        </div>
        {(type === "action" || prompt) && (
          <Textarea
            name="content"
            className="flex-1"
            value={prompt}
            onChange={(e) => setPrompt(e.currentTarget.value)}
            placeholder="Prompt"
          />
        )}
        {type === "style" &&
          !prompt &&
          (!file ? (
            <Dropzone
              disabled={loading}
              noClick
              accept={{
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
              }}
              onDrop={(acceptedFiles) => {
                const acceptedFile = acceptedFiles.at(0)
                if (acceptedFile) {
                  setFile(acceptedFile)
                }
              }}>
              {({ getRootProps, getInputProps, open }) => (
                <div
                  className="border-1 border-neutral-200 border-dashed flex flex-col items-center justify-center gap-2 flex-1"
                  {...getRootProps()}>
                  <input {...getInputProps()} />
                  <p>Upload file from</p>
                  <div className="space-x-2">
                    <Button variant="secondary" size="sm" onClick={() => {}}>
                      Knowledge Base
                    </Button>
                    <span>or</span>
                    <Button type="button" variant="secondary" size="sm" onClick={open}>
                      Computer
                    </Button>
                  </div>
                  {error && <small className="w-4/7 text-center text-red-500">{error}</small>}
                </div>
              )}
            </Dropzone>
          ) : (
            !prompt &&
            (loading ? (
              <div className="border-1 border-neutral-200 border-dashed flex flex-col items-center justify-center gap-2 flex-1">
                <div className="flex gap-1 items-center">
                  <IconLoader2 className="animate-spin" />
                  Processing
                  <span className="inline-block max-w-[30ch] text-nowrap text-ellipsis overflow-clip">{file.name}</span>
                </div>
              </div>
            ) : (
              <div className="border-1 border-neutral-200 border-dashed flex flex-col items-center justify-center gap-2 flex-1">
                <p className="text-center">
                  What would you like to extract from{" "}
                  <span className="inline-block max-w-[30ch] text-nowrap text-ellipsis overflow-clip">{file.name}</span>
                  ?
                </p>
                <Button size="sm" variant="outline" onClick={() => extractPrompt("structure")}>
                  Structure
                </Button>
                <Button size="sm" variant="outline" onClick={() => extractPrompt("format")}>
                  Format
                </Button>
                <Button size="sm" variant="outline" onClick={() => extractPrompt("writing_style")}>
                  Writing Style
                </Button>
              </div>
            ))
          ))}
        {prompt && file && (
          <small className="flex items-center text-xs gap-1">
            {loading && <IconLoader2 className="animate-spin inline size-4" />}
            Creat{loading ? "ing" : "ed"} using{" "}
            <span className="inline-block max-w-[30ch] text-nowrap text-ellipsis overflow-clip">{file.name}</span>{" "}
            {!loading && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    data-testid="new-file-button"
                    variant="link"
                    size="sm"
                    className="text-xs text-blue-500 underline p-0 size-min gap-2 rounded-lg active:scale-100">
                    Change
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="flex flex-col p-1 w-max rounded-xl" align="end">
                  <Button variant="ghost" size="sm" className="h-8 px-2 justify-start">
                    From Knowledge Base
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 px-2 justify-start">
                    <input
                      data-testid="upload-from-computer"
                      type="file"
                      multiple
                      title=""
                      className="absolute inset-0 opacity-0 cursor-pointer file:cursor-pointer"
                      accept=".docx"
                      onChange={(e) => {
                        const file = e.target.files?.item(0)
                        if (file) {
                          setPrompt("")
                          setFile(file)
                        }
                      }}
                    />
                    From Computer
                  </Button>
                </PopoverContent>
              </Popover>
            )}
          </small>
        )}
      </form>
      <footer className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={() => onClose()}>
          Cancel
        </Button>
        <Button type="submit" form="prompt-form" variant="primary" size="sm">
          {isPending && <IconLoader2 className="animate-spin" />}
          Save
        </Button>
      </footer>
    </section>
  )
}
