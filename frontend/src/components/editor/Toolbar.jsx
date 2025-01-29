import { useEffect, useLayoutEffect, useRef, useState } from "react"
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
import MoreMenu from "./MoreMenu"
import PredefinedStyleSelector from "./PredefinedStyleSelector"
import PromptFieldButton from "./PromptFieldButton"

export default function Toolbar() {
  const { editor } = useCurrentEditor()
  const toolbarRef = useRef(null)
  const controls = [
    <Toggle
      value="undo"
      key="undo"
      aria-label="Undo"
      disabled={!editor.can().undo()}
      pressed={false}
      onClick={() => {
        editor.chain().focus().undo().run()
      }}>
      <Undo2Icon />
    </Toggle>,
    <Toggle
      value="redo"
      key="redo"
      aria-label="Redo"
      disabled={!editor.can().redo()}
      pressed={false}
      onClick={() => {
        editor.chain().focus().redo().run()
      }}>
      <Redo2Icon />
    </Toggle>,
    <PredefinedStyleSelector key="styles" />,
    <FontFamilySelector key="fontFamily" />,
    <FontSizeSelector key="fontSize" />,
    <ColorPicker key="fontColor" />,
    <Toggle
      value="bold"
      key="bold"
      aria-label="Toggle bold"
      pressed={editor.isActive("bold")}
      onPressedChange={() => {
        editor.chain().focus().toggleBold().run()
      }}>
      <Bold />
    </Toggle>,
    <Toggle
      value="italic"
      key="italic"
      aria-label="Toggle italic"
      pressed={editor.isActive("italic")}
      onPressedChange={() => {
        editor.chain().focus().toggleItalic().run()
      }}>
      <Italic />
    </Toggle>,
    <Toggle
      value="underline"
      key="underline"
      aria-label="Toggle underline"
      pressed={editor.isActive("underline")}
      onPressedChange={() => {
        editor.chain().focus().toggleUnderline().run()
      }}>
      <UnderlineIcon />
    </Toggle>,
    <Toggle
      value="strikethrough"
      key="strikethrough"
      aria-label="Toggle strikethrough"
      pressed={editor.isActive("strike")}
      onPressedChange={() => {
        editor.chain().focus().toggleStrike().run()
      }}>
      <Strikethrough />
    </Toggle>,
    <Toggle
      value="code"
      key="code"
      aria-label="Toggle code"
      pressed={editor.isActive("code")}
      onPressedChange={() => {
        editor.chain().focus().toggleCode().run()
      }}>
      <CodeIcon />
    </Toggle>,
    <AlignmentMenu key="alignment" />,
    <Toggle
      value="clear_formatting"
      key="clear_formatting"
      pressed={false}
      aria-label="Clear Formatting"
      onClick={() => {
        editor.chain().focus().unsetAllMarks().run()
      }}>
      <RemoveFormattingIcon />
    </Toggle>,
    <Toggle
      value="unordered_list"
      key="unordered_list"
      aria-label="Toggle Unordered List"
      pressed={editor.isActive("bulletList")}
      onPressedChange={() => {
        editor.chain().focus().toggleBulletList().run()
      }}>
      <ListIcon />
    </Toggle>,
    <Toggle
      value="ordered_list"
      key="ordered_list"
      aria-label="Toggle Ordered List"
      pressed={editor.isActive("orderedList")}
      onPressedChange={() => {
        editor.chain().focus().toggleOrderedList().run()
      }}>
      <ListOrderedIcon />
    </Toggle>,
    <AnchorLink key="anchor" />,
    <ImagePicker key="image" />,
    <Toggle
      value="table"
      key="table"
      pressed={false}
      aria-label="Add Table"
      onClick={() => {
        editor.chain().focus().insertTable().run()
      }}>
      <TableIcon />
    </Toggle>,
    <CheckFeatureFlag key="generate" eligibleRoles={["developer"]}>
      <Generate />
    </CheckFeatureFlag>,
    <PromptFieldButton key="promptField" />,
  ]
  const [difference, setDifference] = useState(controls.length)

  useLayoutEffect(() => {
    const toolbar = toolbarRef.current
    // IntersectionObserver to know when a toolbar button is no longer visible on screen
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          let idx = Array.prototype.indexOf.call(toolbar.children, entry.target)
          if (idx === -1) {
            continue
          }

          if (entry.intersectionRatio <= 0.75) {
            setDifference((diff) => Math.min(diff, idx))
            entry.target.style.opacity = 0
            entry.target.style.pointerEvents = "none"
          } else {
            setDifference((diff) => Math.max(diff, idx))
            entry.target.style = {}
          }
        }
      },
      { root: toolbar, threshold: [0, 0.25, 0.5, 0.75, 1] },
    )

    for (let idx = 0; idx < toolbar.children.length; idx++) {
      const element = toolbarRef.current.children[idx]
      observer.observe(element)
    }
    return () => {
      for (let idx = 0; idx < toolbar.children.length; idx++) {
        const element = toolbar.children[idx]
        observer.unobserve(element)
      }
      observer.disconnect()
    }
  }, [])

  return (
    <ToggleGroup type="single" className="!justify-start p-2">
      <div className="flex gap-2 overflow-hidden" ref={toolbarRef}>
        {controls}
      </div>
      {/* HACK: we need length - 2 here because the number of actual controls and number of rendered control doesn't match here.
                it's happening because of CheckFeatureFlag component that is returning null (renders nothing) when user doesn't have access to the feature.
       */}
      {difference < controls.length - 2 && (
        <MoreMenu>
          <div className="flex flex-wrap gap-2">{controls.slice(difference)}</div>
        </MoreMenu>
      )}
    </ToggleGroup>
  )
}
