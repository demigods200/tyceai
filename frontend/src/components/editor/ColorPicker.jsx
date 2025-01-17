import { Input } from "@/components/ui/input"
import { Toggle } from "../ui/toggle"
import { useEditorContext } from "./TiptapEditor"

export default function ColorPicker({ fontColor, setFontColor }) {
  const editor = useEditorContext()

  return (
    <Toggle pressed={false} className="border-none" value="font-color" aria-label="font-color" asChild>
      <Input
        type="color"
        value={fontColor}
        className="p-1 h-10 w-10 border-none border-0 cursor-pointer"
        onChange={(e) => {
          editor.chain().focus().setColor(e.target.value).run()
          setFontColor(e.target.value)
        }}
      />
    </Toggle>
  )
}
