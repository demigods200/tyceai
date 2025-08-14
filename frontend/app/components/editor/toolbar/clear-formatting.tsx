import { IconClearFormatting } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function ClearFormatting() {
  const { editor } = useCurrentEditor()

  return (
    <Toggle
      size="sm"
      value="clear_formatting"
      key="clear_formatting"
      pressed={false}
      aria-label="Clear Formatting"
      onClick={() => {
        editor?.chain().focus().unsetAllMarks().run()
      }}>
      <IconClearFormatting />
    </Toggle>
  )
}
