import { useCurrentEditor } from "@tiptap/react"

import { Input } from "@/components/ui/input"
import { Toggle } from "../ui/toggle"

export default function ColorPicker() {
  const { editor } = useCurrentEditor()

  return (
    <Toggle pressed={false} className="border-none" value="font-color" aria-label="font-color" asChild>
      <Input
        type="color"
        value={editor.getAttributes("textStyle").color || "#000000"}
        className="p-1 h-10 w-10 border-none border-0 cursor-pointer"
        onChange={(e) => {
          editor.chain().focus().setColor(e.target.value).run()
          setFontColor(e.target.value)
        }}
      />
    </Toggle>
  )
}
