import { getAttrFromCellSelection } from "@/tiptap/extensions/ExtendedTable/utils"
import { IconBucketDroplet, IconDropletOff } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"
import * as ReactColor from "react-color"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"
import { colors } from "./constants"

export default function CellBackgroundColor() {
  const { editor } = useCurrentEditor()
  const selectedColor = useEditorState({
    editor,
    selector({ editor }) {
      return getAttrFromCellSelection<string>(editor, (attrs) => [attrs?.background])
    },
  })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Toggle size="sm" aria-label="Toggle cell border" pressed={false}>
          <IconBucketDroplet />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <Button
          className="w-full justify-start mb-2 px-2"
          variant="ghost"
          size="sm"
          onClick={() => editor?.chain().focus().unsetCellBackground().run()}>
          <IconDropletOff />
          None
        </Button>
        <ReactColor.CirclePicker
          width="100%"
          color={selectedColor || undefined}
          colors={colors}
          circleSize={18}
          circleSpacing={4}
          onChange={(color) => editor?.chain().focus().setCellBackground(color.hex).run()}
        />
      </PopoverContent>
    </Popover>
  )
}
