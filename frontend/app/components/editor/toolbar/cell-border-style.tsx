import { IconBorderStyle2, IconCheck } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Toggle } from "@/components/ui/toggle"

const BORDER_TYPES = [
  { label: "Solid", value: "solid" },
  { label: "Dotted", value: "dotted" },
  { label: "Dashed", value: "dashed" },
  // { label: "Double", value: "double" },
] as const

export default function CellBorder() {
  const { editor } = useCurrentEditor()

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Toggle value="cell-border" key="cell-border" size="sm" aria-label="Toggle cell border" pressed={false}>
          <IconBorderStyle2 />
        </Toggle>
      </PopoverTrigger>
      <PopoverContent className="flex flex-col w-min p-1">
        {BORDER_TYPES.map((type) => (
          <Button
            key={type.value}
            variant="ghost"
            size="sm"
            className="w-24 px-2"
            onClick={() => editor?.chain().setBorderStyle(type.value).run()}>
            <IconCheck className={type.value !== "solid" ? "opacity-0" : undefined} />
            <span className="w-full h-px border-b-1 border-b-black" style={{ borderBottomStyle: type.value }} />
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
