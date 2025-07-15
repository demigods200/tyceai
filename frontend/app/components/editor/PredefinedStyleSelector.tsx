import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Toggle } from "@/components/ui/toggle"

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
] as const

export default function PredefinedStyleSelector() {
  const { editor } = useCurrentEditor()
  const style = useEditorState({
    editor,
    selector(context) {
      let style = "Paragraph"
      if (context.editor?.isActive("heading")) {
        style = "Heading " + context.editor.getAttributes("heading").level
      }
      return style
    },
  })

  return (
    <Select
      value={style ?? ""}
      onValueChange={(style) => {
        const node = styles.find((s) => s.label === style)
        if (node && node.type === "heading") {
          editor?.chain().focus().setHeading(node.attrs).selectParentNode().unsetAllMarks().run()
        }
        if (node?.type === "paragraph") {
          editor?.chain().focus().setParagraph().selectParentNode().unsetAllMarks().run()
        }
      }}>
      <Toggle
        value="predefined-style"
        size="sm"
        pressed={false}
        aria-label="predefined-style"
        className="ring-transparent! ring-offset-transparent! justify-between aria-expanded:bg-neutral-100"
        asChild>
        <SelectTrigger className="w-[120px] bg-transparent border-0">
          <SelectValue />
        </SelectTrigger>
      </Toggle>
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
