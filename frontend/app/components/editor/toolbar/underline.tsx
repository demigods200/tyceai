import { IconUnderline } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function Underline() {
  const { editor } = useCurrentEditor()
  const isUnderline =
    useEditorState({
      editor,
      selector({ editor }) {
        return editor?.isActive("underline")
      },
    }) ?? false

  return (
    <Toggle
      value="underline"
      key="underline"
      size="sm"
      aria-label="Toggle underline"
      pressed={isUnderline}
      onPressedChange={() => {
        editor?.chain().focus().toggleUnderline().run()
      }}>
      <IconUnderline />
    </Toggle>
  )
}
