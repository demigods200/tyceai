import { IconBorderStyle2, IconPencilMinus } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"
import * as ReactColor from "react-color"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"
import { colors } from "./constants"

export default function CellBorderColor() {
  const { editor } = useCurrentEditor()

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
          colors={colors}
          circleSize={18}
          circleSpacing={4}
          onChange={(color) => editor?.chain().focus().setBorderColor(color.hex).run()}
        />
      </PopoverContent>
    </Popover>
  )
}
