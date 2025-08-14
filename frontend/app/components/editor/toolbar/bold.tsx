import { IconBold } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function Bold() {
  const { editor } = useCurrentEditor()
  const isBold =
    useEditorState({
      editor,
      selector({ editor }) {
        return editor?.isActive("bold")
      },
    }) ?? false

  return (
    <Toggle
      value="bold"
      key="bold"
      size="sm"
      aria-label="Toggle bold"
      pressed={isBold}
      onPressedChange={() => {
        editor?.chain().focus().toggleBold().run()
      }}>
      <IconBold />
    </Toggle>
  )
}
