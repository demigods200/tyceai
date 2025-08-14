import { IconTable } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { Toggle } from "@/components/ui/toggle"

export default function Table() {
  const { editor } = useCurrentEditor()

  return (
    <Toggle
      value="table"
      key="table"
      size="sm"
      pressed={false}
      aria-label="Add Table"
      onClick={() => {
        editor?.chain().focus().insertTable().run()
      }}>
      <IconTable />
    </Toggle>
  )
}
