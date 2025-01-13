import { Input } from "@/components/ui/input"
import { ToggleGroupItem } from "@/components/ui/toggle-group"
import { useEditorContext } from "./Editor"

export default function ColorPicker({ fontColor, setFontColor }) {
  const editor = useEditorContext()

  return (
    <ToggleGroupItem className="border-none" value="font-color" aria-label="font-color" asChild>
      <Input
        type="color"
        value={fontColor}
        className="p-0 h-10 w-10 border-none border-0 bg-gray-300"
        onChange={(e) => {
          editor.chain().focus().setColor(e.target.value).run()
          setFontColor(e.target.value)
        }}
      />
    </ToggleGroupItem>
  )
}
