import { useCurrentEditor } from "@tiptap/react"

import { Toggle } from "../ui/toggle"

export default function ColorPicker() {
  const { editor } = useCurrentEditor()
  const color = editor.getAttributes("textStyle").color || "#000000"

  return (
    <Toggle
      pressed={false}
      className="border-none rounded-lg appearance-none ring-0 size-9"
      style={{ backgroundColor: color }}
      value="font-color"
      asChild
      aria-label="font-color">
      <label>
        <input
          type="color"
          value={color}
          className="invisible max-w-5"
          onChange={(e) => {
            editor.chain().focus().setColor(e.target.value).run()
          }}
        />
      </label>
    </Toggle>
  )
}
