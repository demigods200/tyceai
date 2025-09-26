import { getAttrFromCellSelection } from "@/tiptap/extensions/ExtendedTable/utils"
import { IconPencilMinus } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"
import * as ReactColor from "react-color"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"
import { colors } from "./constants"

export default function CellBorderColor() {
  const { editor } = useCurrentEditor()
  const selectedColor = useEditorState({
    editor,
    selector({ editor }) {
      return getAttrFromCellSelection<string>(editor, (attrs) => [
        attrs?.borderTop?.color,
        attrs?.borderBottom?.color,
        attrs?.borderLeft?.color,
        attrs?.borderRight?.color,
      ])
    },
  })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Toggle value="cell-border" key="cell-border" size="sm" aria-label="Toggle cell border" pressed={false}>
          <IconPencilMinus />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <ReactColor.CirclePicker
          width="100%"
          color={selectedColor || undefined}
          colors={colors}
          circleSize={18}
          circleSpacing={4}
          onChange={(color) => editor?.chain().focus().setBorderColor(color.hex).run()}
        />
      </PopoverContent>
    </Popover>
  )
}
