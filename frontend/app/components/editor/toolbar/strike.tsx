import { IconStrikethrough } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function Strike() {
  const { editor } = useCurrentEditor()
  const isStrike =
    useEditorState({
      editor,
      selector({ editor }) {
        return editor?.isActive("strike")
      },
    }) ?? false

  return (
    <Toggle
      value="strikethrough"
      key="strikethrough"
      size="sm"
      aria-label="Toggle strikethrough"
      pressed={isStrike}
      onPressedChange={() => {
        editor?.chain().focus().toggleStrike().run()
      }}>
      <IconStrikethrough />
    </Toggle>
  )
}
