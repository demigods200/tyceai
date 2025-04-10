import { useCurrentEditor } from "@tiptap/react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroupItem } from "../ui/toggle-group"

export default function FontSizeSelector() {
  const { editor } = useCurrentEditor()

  return (
    <Select
      value={editor.getAttributes("textStyle").fontSize || 12}
      onValueChange={(fontSize) => {
        editor.chain().focus().setFontSize(fontSize).run()
      }}>
      <ToggleGroupItem
        size="sm"
        value="font-size"
        className="ring-transparent! ring-offset-transparent!"
        aria-label="Font Size"
        asChild>
        <SelectTrigger className="min-w-[80px] w-[80px] bg-transparent h-9 justify-between border-0">
          <SelectValue />
        </SelectTrigger>
      </ToggleGroupItem>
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
