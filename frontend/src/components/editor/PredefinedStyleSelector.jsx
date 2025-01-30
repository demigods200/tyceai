import { ToggleGroupItem } from "@radix-ui/react-toggle-group"
import { useCurrentEditor } from "@tiptap/react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const styles = [
  {
    type: "heading",
    label: "Heading 1",
    attrs: {
      level: 1,
    },
  },
  {
    type: "heading",
    label: "Heading 2",
    attrs: {
      level: 2,
    },
  },
  {
    type: "heading",
    label: "Heading 3",
    attrs: {
      level: 3,
    },
  },
  {
    type: "heading",
    label: "Heading 4",
    attrs: {
      level: 4,
    },
  },
  {
    type: "heading",
    label: "Heading 5",
    attrs: {
      level: 5,
    },
  },
  {
    type: "heading",
    label: "Heading 6",
    attrs: {
      level: 6,
    },
  },
  {
    type: "paragraph",
    label: "Paragraph",
  },
]

export default function PredefinedStyleSelector() {
  const { editor } = useCurrentEditor()
  let style = "Paragraph"
  if (editor.isActive("heading")) {
    style = "Heading " + editor.getAttributes("heading").level
  }

  return (
    <Select
      value={style}
      onValueChange={(style) => {
        const node = styles.find((s) => s.label === style)
        if (node.type === "heading") {
          editor.chain().focus().setHeading(node.attrs).run()
        }
        if (node.type === "paragraph") {
          editor.chain().focus().setParagraph().run()
        }
        setStyle(style)
      }}>
      <ToggleGroupItem value="font-family" aria-label="font-family" asChild>
        <SelectTrigger className="w-[180px]">
          <SelectValue />
        </SelectTrigger>
      </ToggleGroupItem>
      <SelectContent>
        {styles.map((style) => (
          <SelectItem key={style.label} value={style.label}>
            {style.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
