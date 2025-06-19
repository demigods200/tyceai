import { useCurrentEditor } from "@tiptap/react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Toggle } from "../ui/toggle"

export default function FontSizeSelector() {
  const { editor } = useCurrentEditor()

  return (
    <Select
      value={editor.getAttributes("textStyle").fontSize || 12}
      onValueChange={(fontSize) => {
        editor.chain().focus().setFontSize(fontSize).run()
      }}>
      <Toggle
        size="sm"
        value="font-size"
        pressed={false}
        className="ring-transparent! ring-offset-transparent! aria-expanded:bg-neutral-100"
        aria-label="Font Size"
        asChild>
        <SelectTrigger className="min-w-[80px] w-[80px] bg-transparent justify-between border-0">
          <SelectValue />
        </SelectTrigger>
      </Toggle>
      <SelectContent>
        {new Array(60).fill(null).map((_, idx) => (
          <SelectItem key={idx} value={idx + 1}>
            {idx + 1}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
