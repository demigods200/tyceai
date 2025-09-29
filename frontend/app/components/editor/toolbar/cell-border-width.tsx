import { getAttrFromCellSelection } from "@/tiptap/extensions/ExtendedTable/utils"
import { IconBorderStyle, IconCheck } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"

const BORDER_WIDTHS = [
  { label: "0pt", value: 0 },
  { label: "0.5pt", value: 0.5 },
  { label: "0.75pt", value: 0.75 },
  { label: "1pt", value: 1 },
  { label: "1.5pt", value: 1.5 },
  { label: "2.25pt", value: 2.25 },
  { label: "3pt", value: 3 },
  { label: "4.5pt", value: 4.5 },
  { label: "6pt", value: 6 },
] as const

export default function CellBorderWidth() {
  const { editor } = useCurrentEditor()
  const selectedWidth = useEditorState({
    editor,
    selector({ editor }) {
      return getAttrFromCellSelection<number>(editor, (attrs) => [
        attrs?.borderTop?.width,
        attrs?.borderBottom?.width,
        attrs?.borderLeft?.width,
        attrs?.borderRight?.width,
      ])
    },
  })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Toggle value="cell-border" key="cell-border" size="sm" aria-label="Toggle cell border" pressed={false}>
          <IconBorderStyle />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent className="flex flex-col w-min p-1">
        {BORDER_WIDTHS.map((width) => (
          <Button
            key={width.value}
            variant="ghost"
            size="sm"
            className="w-full justify-start font-normal px-2"
            onClick={() => editor?.chain().setBorderWidth(width.value).run()}>
            <IconCheck className={!selectedWidth || width.value !== selectedWidth ? "opacity-0" : undefined} />
            {width.label}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
