import { AlignCenterIcon, AlignJustifyIcon, AlignLeftIcon, AlignRightIcon } from "lucide-react"

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group"
import { useEditorContext } from "./TiptapEditor"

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

export default function AlignmentMenu({ align, setAlign }) {
  const editor = useEditorContext()

  return (
    <Popover>
      <ToggleGroupItem value="align" aria-label="text alignment" asChild>
        <PopoverTrigger asChild>
          <AlignLeftIcon />
        </PopoverTrigger>
      </ToggleGroupItem>
      <PopoverContent className="w-52">
        <ToggleGroup type="single" className="w-full" value={align}>
          {alignments.map((alignment) => (
            <ToggleGroupItem
              key={alignment.value}
              value={alignment.value}
              aria-label={alignment.value}
              onClick={() => {
                editor?.commands.setTextAlign(alignment.value)
                setAlign(alignment.value)
              }}>
              <alignment.icon />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </PopoverContent>
    </Popover>
  )
}
