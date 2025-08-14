import { IconArrowForwardUp } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function Redo() {
  const { editor } = useCurrentEditor()
  const canRedo = useEditorState({
    editor,
    selector({ editor }) {
      return editor?.can().redo()
    },
  })

  return (
    <Toggle
      value="redo"
      key="redo"
      size="sm"
      aria-label="Redo"
      disabled={!canRedo}
      pressed={false}
      onClick={() => {
        editor?.chain().focus().redo().run()
      }}>
      <IconArrowForwardUp />
    </Toggle>
  )
}
