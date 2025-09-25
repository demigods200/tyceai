import { IconBucketDroplet, IconDropletOff } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"
import * as ReactColor from "react-color"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"
import { colors } from "./constants"

export default function CellBackgroundColor() {
  const { editor } = useCurrentEditor()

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
          onClick={() => editor?.chain().focus().unsetHighlight().run()}>
          <IconDropletOff />
          None
        </Button>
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
