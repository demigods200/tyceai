import { PopoverTrigger } from "@radix-ui/react-popover"
import { IconTextColor } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"
import * as ReactColor from "react-color"

import { Popover, PopoverContent } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"
import { colors } from "./constants"

export default function FontColor() {
  const { editor } = useCurrentEditor()
  const color = useEditorState({
    editor,
    selector({ editor }) {
      return (
        editor?.getAttributes("textStyle")?.color ||
        editor?.getAttributes("paragraph")?.color ||
        editor?.getAttributes("heading")?.color ||
        editor?.getAttributes("listItem")?.color ||
        "#000000"
      )
    },
  })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Toggle pressed={false} size="sm" value="font-color" aria-label="Set Font Color">
          <IconTextColor style={{ color: color, width: "1.3rem", height: "1.3rem" }} />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <ReactColor.CirclePicker
          width="100%"
          colors={colors}
          circleSize={18}
          circleSpacing={4}
          onChange={(color) => editor?.chain().focus().setColor(color.hex).run()}
        />
      </PopoverContent>
    </Popover>
  )
}
