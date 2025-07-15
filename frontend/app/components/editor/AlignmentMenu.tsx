import { IconAlignCenter, IconAlignJustified, IconAlignLeft, IconAlignRight } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Toggle } from "../ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group"

const alignments = [
  {
    icon: IconAlignLeft,
    value: "left",
  },
  {
    icon: IconAlignJustified,
    value: "justify",
  },
  {
    icon: IconAlignCenter,
    value: "center",
  },
  {
    icon: IconAlignRight,
    value: "right",
  },
]

export default function AlignmentMenu() {
  const { editor } = useCurrentEditor()
  const currentAlignment = useEditorState({
    editor,
    selector(context) {
      return alignments.find((alignment) => context.editor?.isActive({ textAlign: alignment.value }))
    },
  })

  const Icon = currentAlignment?.icon ?? IconAlignLeft

  return (
    <Popover>
      <Toggle value="align" aria-label="text alignment" pressed={false} size="sm" asChild>
        <PopoverTrigger asChild>
          <Icon />
        </PopoverTrigger>
      </Toggle>
      <PopoverContent className="w-min p-1">
        <ToggleGroup type="single" className="w-full" value={currentAlignment?.value ?? "left"}>
          {alignments.map((alignment) => (
            <ToggleGroupItem
              key={alignment.value}
              value={alignment.value}
              aria-label={alignment.value}
              onClick={() => {
                editor?.commands.setTextAlign(alignment.value)
              }}>
              <alignment.icon />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </PopoverContent>
    </Popover>
  )
}
