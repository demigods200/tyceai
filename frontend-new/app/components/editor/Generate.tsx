import { IconSparkles } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Textarea } from "../ui/textarea"
import { Toggle } from "../ui/toggle"

export default function Generate() {
  const { editor } = useCurrentEditor()

  if (!editor) {
    return null
  }

  return (
    <Popover>
      <Toggle pressed={false} value="generate" aria-label="generate using ai" asChild>
        <PopoverTrigger asChild>
          <IconSparkles />
        </PopoverTrigger>
      </Toggle>
      <PopoverContent className="w-80">
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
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
