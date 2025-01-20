import { useState } from "react"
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

import { CheckFeatureFlag } from "../demo/CheckFeatureFlag"
import { Toggle } from "../ui/toggle"
import { ToggleGroup } from "../ui/toggle-group"
import AlignmentMenu from "./AlignmentMenu"
import AnchorLink from "./AnchorLink"
import ColorPicker from "./ColorPicker"
import FontFamilySelector from "./FontFamilySelector"
import FontSizeSelector from "./FontSizeSelector"
import Generate from "./Generate"
import ImagePicker from "./ImagePicker"
import PredefinedStyleSelector from "./PredefinedStyleSelector"
import PromptFieldButton from "./PromptFieldButton"
import { useEditorContext } from "./TiptapEditor"

export default function Toolbar() {
  const editor = useEditorContext()
  const [toolbar, setToolbar] = useState({
    bold: false,
    underline: false,
    italic: false,
    strike: false,
    code: false,
    fontFamily: "Times New Roman",
    fontColor: "#000000",
    fontSize: 12,
    bulletList: false,
    orderedList: false,
    style: "Paragraph",
    align: "left",
  })

  if (!editor) {
    return
  }

  function updateState() {
    let style = "Paragraph"
    if (editor.isActive("heading")) {
      style = "Heading " + editor.getAttributes("heading").level
    }
    setToolbar({
      bold: editor.isActive("bold") || false,
      underline: editor.isActive("underline") || false,
      italic: editor.isActive("italic") || false,
      strike: editor.isActive("strike") || false,
      code: editor.isActive("code") || false,
      fontFamily: editor.getAttributes("textStyle").fontFamily || "Times New Roman",
      fontColor: editor.getAttributes("textStyle").color || "#000000",
      fontSize: editor.getAttributes("textStyle").fontSize || 12,
      bulletList: editor.isActive("bulletList") || false,
      orderedList: editor.isActive("orderedList") || false,
      style,
    })
  }

  editor.on("selectionUpdate", updateState)

  return (
    <ToggleGroup type="single" className="!justify-start py-2">
      <Toggle
        value="undo"
        aria-label="Undo"
        disabled={!editor.can().undo()}
        onClick={() => {
          editor.chain().focus().undo().run()
        }}>
        <Undo2Icon />
      </Toggle>
      <Toggle
        value="redo"
        aria-label="Redo"
        disabled={!editor.can().undo()}
        onClick={() => {
          editor.chain().focus().redo().run()
        }}>
        <Redo2Icon />
      </Toggle>
      <PredefinedStyleSelector style={toolbar.style} setStyle={updateState} />
      <FontFamilySelector fontFamily={toolbar.fontFamily} setFontFamily={updateState} />
      <FontSizeSelector fontSize={toolbar.fontSize} setFontSize={updateState} />
      <ColorPicker fontColor={toolbar.fontColor} setFontColor={updateState} />
      <Toggle
        value="bold"
        aria-label="Toggle bold"
        pressed={toolbar.bold}
        onPressedChange={() => {
          editor.chain().focus().toggleBold().run()
          updateState()
        }}>
        <Bold />
      </Toggle>
      <Toggle
        value="italic"
        aria-label="Toggle italic"
        pressed={toolbar.italic}
        onPressedChange={() => {
          editor.chain().focus().toggleItalic().run()
          updateState()
        }}>
        <Italic />
      </Toggle>
      <Toggle
        value="underline"
        aria-label="Toggle underline"
        pressed={toolbar.underline}
        onPressedChange={() => {
          editor.chain().focus().toggleUnderline().run()
          updateState()
        }}>
        <UnderlineIcon />
      </Toggle>
      <Toggle
        value="strikethrough"
        aria-label="Toggle strikethrough"
        pressed={toolbar.strike}
        onPressedChange={() => {
          editor.chain().focus().toggleStrike().run()
          updateState()
        }}>
        <Strikethrough />
      </Toggle>
      <Toggle
        value="code"
        aria-label="Toggle code"
        pressed={toolbar.code}
        onPressedChange={() => {
          editor.chain().focus().toggleCode().run()
          updateState()
        }}>
        <CodeIcon />
      </Toggle>
      <AlignmentMenu align={toolbar.align} setAlign={updateState} />
      <Toggle
        value="clear_formatting"
        pressed={false}
        aria-label="Clear Formatting"
        onClick={() => {
          editor.chain().focus().unsetAllMarks().run()
          updateState()
        }}>
        <RemoveFormattingIcon />
      </Toggle>
      <Toggle
        value="unordered_list"
        aria-label="Toggle Unordered List"
        pressed={toolbar.bulletList}
        onPressedChange={(bulletList) => {
          editor.chain().focus().toggleBulletList().run()
          setToolbar((tool) => ({ ...tool, bulletList }))
        }}>
        <ListIcon />
      </Toggle>
      <Toggle
        value="ordered_list"
        aria-label="Toggle Ordered List"
        pressed={toolbar.orderedList}
        onPressedChange={() => {
          editor.chain().focus().toggleOrderedList().run()
          updateState()
        }}>
        <ListOrderedIcon />
      </Toggle>
      <AnchorLink />
      <ImagePicker />
      <Toggle
        value="table"
        pressed={false}
        aria-label="table"
        onClick={() => {
          editor.chain().focus().insertTable().run()
        }}>
        <TableIcon />
      </Toggle>
      <CheckFeatureFlag eligibleRoles={["developer"]}>
        <Generate />
      </CheckFeatureFlag>
      <PromptFieldButton />
    </ToggleGroup>
  )
}
