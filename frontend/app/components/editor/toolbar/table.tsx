import { IconTable } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import TableGrid from "@/components/editor/table-grid"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"

export default function Table() {
  const { editor } = useCurrentEditor()

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Toggle value="table" key="table" size="sm" pressed={false} aria-label="Add Table">
          <IconTable />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent className="w-max p-1">
        <TableGrid onSelect={(rows, cols) => editor?.chain().focus().insertTable({ rows, cols }).run()} />
      </PopoverContent>
    </Popover>
  )
}
