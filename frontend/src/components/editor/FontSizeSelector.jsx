import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroupItem } from "../ui/toggle-group"
import { useEditorContext } from "./TiptapEditor"

export default function FontSizeSelector({ fontSize, setFontSize }) {
  const editor = useEditorContext()

  return (
    <Select
      value={fontSize}
      onValueChange={(fontSize) => {
        editor.chain().focus().setFontSize(fontSize).run()
        setFontSize(fontSize)
      }}>
      <ToggleGroupItem value="font-size" aria-label="Font Size" asChild>
        <SelectTrigger className="w-[80px] bg-white">
          <SelectValue />
        </SelectTrigger>
      </ToggleGroupItem>
      <SelectContent>
        {new Array(60)
          .fill(null)
          .map((_, idx) => idx)
          .filter((idx) => idx > 8)
          .map((idx) => (
            <SelectItem key={idx} value={idx + 1}>
              {idx + 1}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  )
}
