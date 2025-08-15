import { IconListNumbers } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function OrderedList() {
  const { editor } = useCurrentEditor()
  const isOrderedList =
    useEditorState({
      editor,
      selector({ editor }) {
        return editor?.isActive("orderedList")
      },
    }) ?? false

  return (
    <Toggle
      value="ordered_list"
      key="ordered_list"
      size="sm"
      aria-label="Toggle Ordered List"
      pressed={isOrderedList}
      onPressedChange={() => {
        editor?.chain().focus().toggleOrderedList().run()
      }}>
      <IconListNumbers />
    </Toggle>
  )
}
