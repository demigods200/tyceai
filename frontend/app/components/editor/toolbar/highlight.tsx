import { PopoverTrigger } from "@radix-ui/react-popover"
import { IconDropletOff, IconHighlight } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"
import * as ReactColor from "react-color"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"
import { colors } from "./constants"

export default function Highlight() {
  const { editor } = useCurrentEditor()
  const highlight = useEditorState({
    editor,
    selector({ editor }) {
      if (editor?.isActive("highlight")) {
        return editor?.getAttributes("highlight")?.color ?? "yellow"
      }
    },
  })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Toggle pressed={false} size="sm" value="highlight" aria-label="Set Highlight Color">
          <IconHighlight style={{ color: highlight }} />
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
          onChange={(color) => editor?.chain().focus().setHighlight({ color: color.hex }).run()}
        />
      </PopoverContent>
    </Popover>
  )
}
