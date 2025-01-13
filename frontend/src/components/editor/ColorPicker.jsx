import { Input } from "@/components/ui/input"
import { ToggleGroupItem } from "@/components/ui/toggle-group"
import { useEditorContext } from "./Editor"

export default function ColorPicker() {
  const editor = useEditorContext()

  return (
    <ToggleGroupItem value="font-color" aria-label="font-family" asChild>
      <Input
        type="color"
        className="p-0 h-10 w-10 border-none"
        onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
        defaultValue="#000000"
      />
    </ToggleGroupItem>
  )
}
