import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import Dropzone from "react-dropzone"

import apiClient from "@/lib/ky"
import { Button } from "../ui/button"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Textarea } from "../ui/textarea"

type Props = {
  type: "style" | "action"
  onClose: () => void
}

export default function CreatePrompt({ onClose, type }: Props) {
  const [title, setTitle] = useState("")
  const [prompt, setPrompt] = useState("")
  const [fileRef, setFileRef] = useState<File>()
  const queryClient = useQueryClient()

  const { mutate } = useMutation({
    async mutationFn(params: { title: string; fileRef: File | undefined; prompt: string }) {
      return apiClient
        .post("", {
          json: {
            params,
          },
        })
        .json<{ title: string; fileRef: string; prompt: string }>()
    },
    onSuccess(data) {
      queryClient.setQueryData([], (old: any[] = []) => old.concat([data]))
    },
  })

  return (
    <section className="flex flex-col flex-1 gap-4">
      <header className="font-inter">Create New {type === "style" ? "Style Guide" : "Prompt"}</header>
      <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      {type === "style" && (
        <div className="flex flex-col flex-1 gap-2">
          {prompt ? (
            <Textarea className="flex-1" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          ) : (
            <Dropzone
              noClick
              onDrop={(acceptedFiles) => {
                setFileRef(acceptedFiles.at(0))
                let interval = setInterval(() => {
                  setPrompt((prompt) => prompt + "foo bar baz ")
                }, 500)
                setTimeout(() => {
                  clearInterval(interval)
                }, 10000)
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
                    <Button variant="secondary" size="sm" onClick={open}>
                      Computer
                    </Button>
                  </div>
                </div>
              )}
            </Dropzone>
          )}
          {prompt && fileRef && (
            <small className="text-xs">
              Created using{" "}
              <span className="inline-block w-[30ch] text-nowrap text-ellipsis overflow-clip">{fileRef.name}</span>{" "}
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
                    From Computer
                  </Button>
                </PopoverContent>
              </Popover>
            </small>
          )}
        </div>
      )}
      {type === "action" && <div></div>}
      <footer className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onClose}>
          Back
        </Button>
        <Button variant="primary" size="sm" onClick={() => mutate({ title, prompt, fileRef })}>
          Save
        </Button>
      </footer>
    </section>
  )
}
