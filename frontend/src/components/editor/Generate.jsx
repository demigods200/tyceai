import React from "react"
import { NodeSelection, TextSelection } from "@tiptap/pm/state"
import { SparklesIcon } from "lucide-react"

import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Textarea } from "../ui/textarea"
import { ToggleGroupItem } from "../ui/toggle-group"
import { useEditorContext } from "./Editor"

export default function Generate() {
  const editor = useEditorContext()

  return (
    <Popover>
      <ToggleGroupItem value="generate" aria-label="generate using ai" asChild>
        <PopoverTrigger asChild>
          <SparklesIcon />
        </PopoverTrigger>
      </ToggleGroupItem>
      <PopoverContent className="w-80">
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const formData = new FormData(e.target)
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/ai/generate`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ prompt: formData.get("prompt") }),
            })
            const content = await response.json()
            const pos = editor.state.doc.resolve(editor.state.selection.to).pos
            editor.commands.insertContentAt(pos, content)
          }}>
          <div className="grid gap-4">
            <div className="space-y-2">
              <h4 className="font-medium leading-none">Generate Document using AI</h4>
              <p className="text-sm text-muted-foreground">What do you want to generate?</p>
            </div>
          </div>
          <Textarea className="my-4" name="prompt" />
          <Button type="submit">Generate</Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}
