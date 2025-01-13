import { ToggleGroupItem } from "@radix-ui/react-toggle-group"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useEditorContext } from "./Editor"

export default function FontSizeSelector() {
  const editor = useEditorContext()

  return (
    <Select defaultValue={12} onValueChange={(fontSize) => editor.chain().focus().setFontSize(fontSize).run()}>
      <ToggleGroupItem value="font-size" aria-label="Font Size" asChild>
        <SelectTrigger className="w-[80px]">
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
