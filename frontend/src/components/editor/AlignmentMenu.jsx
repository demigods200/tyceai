import { useCurrentEditor } from "@tiptap/react"
import { AlignCenterIcon, AlignJustifyIcon, AlignLeftIcon, AlignRightIcon } from "lucide-react"

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Toggle } from "../ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group"

const alignments = [
  {
    icon: AlignLeftIcon,
    value: "left",
  },
  {
    icon: AlignJustifyIcon,
    value: "justify",
  },
  {
    icon: AlignCenterIcon,
    value: "center",
  },
  {
    icon: AlignRightIcon,
    value: "right",
  },
]

export default function AlignmentMenu() {
  const { editor } = useCurrentEditor()
  const currentAlignment = alignments.find((alignment) => editor.isActive({ textAlign: alignment.value }))
  const Icon = currentAlignment?.icon ?? AlignLeftIcon

  return (
    <Popover>
      <Toggle value="align" aria-label="text alignment" pressed={false} size="sm" asChild>
        <PopoverTrigger asChild>
          <Icon />
        </PopoverTrigger>
      </Toggle>
      <PopoverContent className="w-52">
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
