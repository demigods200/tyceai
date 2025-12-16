import { useState } from "react"

import { Button } from "@/components/ui/button"
import ChatMarkdown from "../chat/chat-markdown"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Textarea } from "../ui/textarea"

type Props = {
  title: string
  prompt: string
  fileRef: string
}

export default function StylePrompt({ title, prompt, fileRef }: Props) {
  const [isEditing, setIsEditing] = useState(false)

  return (
    <section>
      {isEditing ? <Input defaultValue={title} /> : <h3 className="text-sm p-3">{title}</h3>}
      {isEditing ? (
        <Textarea className="flex-1" defaultValue={prompt} />
      ) : (
        <ChatMarkdown className="flex-1 overflow-auto text-sm p-3">{prompt}</ChatMarkdown>
      )}
      <small>
        Created using {fileRef}
        {isEditing && (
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
        )}
      </small>
      {isEditing ? (
        <footer className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => setIsEditing(false)}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={() => setIsEditing(false)}>
            Save
          </Button>
        </footer>
      ) : (
        <footer className="flex justify-end gap-2">
          <Button variant="destructive" size="sm">
            Delete
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}>
            Edit
          </Button>
        </footer>
      )}
    </section>
  )
}
