import { IconItalic } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function Italic() {
  const { editor } = useCurrentEditor()
  const isItalic =
    useEditorState({
      editor,
      selector({ editor }) {
        return editor?.isActive("italic")
      },
    }) ?? false

  return (
    <Toggle
      value="italic"
      key="italic"
      size="sm"
      aria-label="Toggle italic"
      pressed={isItalic}
      onPressedChange={() => {
        editor?.chain().focus().toggleItalic().run()
      }}>
      <IconItalic />
    </Toggle>
  )
}
