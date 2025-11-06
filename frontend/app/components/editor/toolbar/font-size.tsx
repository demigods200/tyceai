import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Toggle } from "@/components/ui/toggle"

export default function FontSize() {
  const { editor } = useCurrentEditor()

  const fontSize = useEditorState({
    editor,
    selector: ({ editor }) => {
      const fontSize =
        editor?.getAttributes("textStyle").fontSize ||
        editor?.getAttributes("paragraph").fontSize ||
        editor?.getAttributes("heading").fontSize ||
        editor?.getAttributes("listItem").fontSize

      if (Number.isNaN(fontSize)) {
        return "12"
      }

      return fontSize?.toString() || "12"
    },
  })

  if (!editor) {
    return null
  }

  return (
    <Select
      value={fontSize}
      onValueChange={(fontSize) => {
        editor.chain().focus().setFontSize(parseInt(fontSize)).run()
      }}>
      <Toggle
        size="sm"
        value="font-size"
        pressed={false}
        className="ring-transparent! ring-offset-transparent! aria-expanded:bg-neutral-100"
        aria-label="Set Font Size"
        asChild>
        <SelectTrigger className="min-w-[80px] w-[80px] bg-transparent justify-between border-0">
          <SelectValue />
        </SelectTrigger>
      </Toggle>
      <SelectContent>
        {Array.from({ length: 60 })
          .fill(null)
          .map((_, idx) => (
            <SelectItem key={idx} value={(idx + 1).toString()}>
              {idx + 1}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  )
}
