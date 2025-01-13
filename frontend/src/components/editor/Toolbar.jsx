import {
  Bold,
  CodeIcon,
  Italic,
  ListIcon,
  ListOrderedIcon,
  Redo2Icon,
  RemoveFormattingIcon,
  Strikethrough,
  TableIcon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import AnchorLink from "./AnchorLink"
import ColorPicker from "./ColorPicker"
import { useEditorContext } from "./Editor"
import FontFamilySelector from "./FontFamilySelector"
import FontSizeSelector from "./FontSizeSelector"
import Generate from "./Generate"
import ImagePicker from "./ImagePicker"

export default function Toolbar() {
  const editor = useEditorContext()

  return (
    <ToggleGroup type="multiple" className="my-2">
      <ToggleGroupItem
        value="undo"
        aria-label="Undo"
        disabled={!editor?.can().undo()}
        onClick={() => {
          editor?.chain().focus().undo().run()
        }}>
        <Undo2Icon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="redo"
        aria-label="Redo"
        disabled={!editor?.can().undo()}
        onClick={() => {
          editor?.chain().focus().redo().run()
        }}>
        <Redo2Icon />
      </ToggleGroupItem>
      <FontFamilySelector />
      <FontSizeSelector />
      <ColorPicker />
      <ToggleGroupItem
        value="bold"
        aria-label="Toggle bold"
        pressed={editor?.isActive("bold")}
        onPressedChange={() => {}}
        onClick={() => {
          editor?.chain().focus().toggleBold().run()
        }}>
        <Bold />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="italic"
        aria-label="Toggle italic"
        onClick={() => {
          editor?.chain().focus().toggleItalic().run()
        }}>
        <Italic />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="underline"
        aria-label="Toggle underline"
        onClick={() => {
          editor?.chain().focus().toggleUnderline().run()
        }}>
        <UnderlineIcon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="strikethrough"
        aria-label="Toggle strikethrough"
        onClick={() => {
          editor?.chain().focus().toggleStrike().run()
        }}>
        <Strikethrough />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="code"
        aria-label="Toggle code"
        onClick={() => {
          editor?.chain().focus().toggleCode().run()
        }}>
        <CodeIcon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="clear_formatting"
        pressed={false}
        aria-label="Clear Formatting"
        onClick={() => {
          editor?.chain().focus().unsetAllMarks().run()
        }}>
        <RemoveFormattingIcon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="unordered_list"
        aria-label="Toggle Unordered List"
        onClick={() => {
          editor?.chain().focus().toggleBulletList().run()
        }}>
        <ListIcon />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="ordered_list"
        aria-label="Toggle Ordered List"
        onClick={() => {
          editor?.chain().focus().toggleOrderedList().run()
        }}>
        <ListOrderedIcon />
      </ToggleGroupItem>
      <AnchorLink />
      <ImagePicker />
      <ToggleGroupItem
        value="table"
        aria-label="table"
        onClick={() => {
          editor?.chain().focus().insertTable().run()
        }}>
        <TableIcon />
      </ToggleGroupItem>
      <Generate />
    </ToggleGroup>
  )
}
