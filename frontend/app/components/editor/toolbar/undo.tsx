import { IconArrowBackUp } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function Undo() {
  const { editor } = useCurrentEditor()
  const canUndo = useEditorState({
    editor,
    selector({ editor }) {
      return editor?.can().undo()
    },
  })

  return (
    <Toggle
      value="undo"
      key="undo"
      size="sm"
      aria-label="Undo"
      disabled={!canUndo}
      pressed={false}
      onClick={() => {
        editor?.chain().focus().undo().run()
      }}>
      <IconArrowBackUp />
    </Toggle>
  )
}
