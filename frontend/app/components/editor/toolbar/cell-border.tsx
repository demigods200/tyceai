import {
  IconBorderAll,
  IconBorderBottom,
  IconBorderInner,
  IconBorderLeft,
  IconBorderNone,
  IconBorderOuter,
  IconBorderRight,
  IconBorderTop,
} from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"

const BORDER_SIDES = [
  { icon: IconBorderNone, label: "No Border", value: "none" },
  { icon: IconBorderTop, label: "Border Top", value: "top" },
  { icon: IconBorderBottom, label: "Border Bottom", value: "bottom" },
  { icon: IconBorderLeft, label: "Border Left", value: "left" },
  { icon: IconBorderRight, label: "Border Right", value: "right" },
  { icon: IconBorderInner, label: "Inside Border", value: "inner" },
  { icon: IconBorderOuter, label: "Outside Border", value: "outer" },
  { icon: IconBorderAll, label: "All Border", value: "all" },
] as const

export default function CellBorder() {
  const { editor } = useCurrentEditor()
  const state = useEditorState({
    editor,
    selector({ editor }) {
      return editor?.view.isDestroyed
    },
  })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Toggle value="cell-border" key="cell-border" size="sm" aria-label="Toggle cell border" pressed={false}>
          <IconBorderAll />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent className="flex flex-col w-min p-1">
        {BORDER_SIDES.map((side) => (
          <Button
            key={side.value}
            variant="ghost"
            size="sm"
            className="w-full justify-start font-normal px-2"
            onClick={() => editor?.chain().setBorder(side.value).run()}>
            <side.icon />
            {side.label}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
