import { useState } from "react"
import { useCurrentEditor } from "@tiptap/react"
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

export default function Toolbar() {
  const { editor } = useCurrentEditor()

  return (
    <ToggleGroup type="single" className="!justify-start p-2">
      <Toggle
        value="undo"
        aria-label="Undo"
        disabled={!editor.can().undo()}
        pressed={false}
        onClick={() => {
          editor.chain().focus().undo().run()
        }}>
        <Undo2Icon />
      </Toggle>
      <Toggle
        value="redo"
        aria-label="Redo"
        disabled={!editor.can().redo()}
        pressed={false}
        onClick={() => {
          editor.chain().focus().redo().run()
        }}>
        <Redo2Icon />
      </Toggle>
      <PredefinedStyleSelector />
      <FontFamilySelector />
      <FontSizeSelector />
      <ColorPicker />
      <Toggle
        value="bold"
        aria-label="Toggle bold"
        pressed={editor.isActive("bold")}
        onPressedChange={() => {
          editor.chain().focus().toggleBold().run()
        }}>
        <Bold />
      </Toggle>
      <Toggle
        value="italic"
        aria-label="Toggle italic"
        pressed={editor.isActive("italic")}
        onPressedChange={() => {
          editor.chain().focus().toggleItalic().run()
        }}>
        <Italic />
      </Toggle>
      <Toggle
        value="underline"
        aria-label="Toggle underline"
        pressed={editor.isActive("underline")}
        onPressedChange={() => {
          editor.chain().focus().toggleUnderline().run()
        }}>
        <UnderlineIcon />
      </Toggle>
      <Toggle
        value="strikethrough"
        aria-label="Toggle strikethrough"
        pressed={editor.isActive("strike")}
        onPressedChange={() => {
          editor.chain().focus().toggleStrike().run()
        }}>
        <Strikethrough />
      </Toggle>
      <Toggle
        value="code"
        aria-label="Toggle code"
        pressed={editor.isActive("code")}
        onPressedChange={() => {
          editor.chain().focus().toggleCode().run()
        }}>
        <CodeIcon />
      </Toggle>
      <AlignmentMenu />
      <Toggle
        value="clear_formatting"
        pressed={false}
        aria-label="Clear Formatting"
        onClick={() => {
          editor.chain().focus().unsetAllMarks().run()
        }}>
        <RemoveFormattingIcon />
      </Toggle>
      <Toggle
        value="unordered_list"
        aria-label="Toggle Unordered List"
        pressed={editor.isActive("bulletList")}
        onPressedChange={() => {
          editor.chain().focus().toggleBulletList().run()
        }}>
        <ListIcon />
      </Toggle>
      <Toggle
        value="ordered_list"
        aria-label="Toggle Ordered List"
        pressed={editor.isActive("orderedList")}
        onPressedChange={() => {
          editor.chain().focus().toggleOrderedList().run()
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
