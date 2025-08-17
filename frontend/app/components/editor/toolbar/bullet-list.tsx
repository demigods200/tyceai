import { IconList } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function BulletList() {
  const { editor } = useCurrentEditor()
  const isBulletList =
    useEditorState({
      editor,
      selector({ editor }) {
        return editor?.isActive("bulletList")
      },
    }) ?? false

  return (
    <Toggle
      value="bullet_list"
      key="bullet_list"
      size="sm"
      aria-label="Toggle Bullet List"
      pressed={isBulletList}
      onPressedChange={() => {
        editor?.chain().focus().toggleBulletList().run()
      }}>
      <IconList />
    </Toggle>
  )
}
