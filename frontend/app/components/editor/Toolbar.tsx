import { useLayoutEffect, useRef, useState } from "react"
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBold,
  IconClearFormatting,
  IconItalic,
  IconList,
  IconListNumbers,
  IconStrikethrough,
  IconTable,
  IconUnderline,
} from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { Separator } from "../ui/separator"
import { Toggle } from "../ui/toggle"
import { ToggleGroup } from "../ui/toggle-group"
import AlignmentMenu from "./AlignmentMenu"
import ColorPicker from "./ColorPicker"
import FontFamilySelector from "./FontFamilySelector"
import FontSizeSelector from "./FontSizeSelector"
import ImagePicker from "./ImagePicker"
import LinkDialog from "./LinkDialog"
import MoreMenu from "./MoreMenu"
import PredefinedStyleSelector from "./PredefinedStyleSelector"
import SpacingMenu from "./SpacingMenu"

export default function Toolbar() {
  const { editor } = useCurrentEditor()
  const toolbarRef = useRef<HTMLDivElement>(null)
  if (!editor) {
    return null
  }
  const controlGroups = [
    [
      <Toggle
        value="undo"
        key="undo"
        size="sm"
        aria-label="Undo"
        disabled={!editor.can().undo()}
        pressed={false}
        onClick={() => {
          editor.chain().focus().undo().run()
        }}>
        <IconArrowBackUp />
      </Toggle>,
      <Toggle
        value="redo"
        key="redo"
        size="sm"
        aria-label="Redo"
        disabled={!editor.can().redo()}
        pressed={false}
        onClick={() => {
          editor.chain().focus().redo().run()
        }}>
        <IconArrowForwardUp />
      </Toggle>,
    ],
    [
      <FontFamilySelector key="fontFamily" />,
      <PredefinedStyleSelector key="styles" />,
      <FontSizeSelector key="fontSize" />,
    ],
    [
      <Toggle
        value="bold"
        key="bold"
        size="sm"
        aria-label="Toggle bold"
        pressed={editor.isActive("bold")}
        onPressedChange={() => {
          editor.chain().focus().toggleBold().run()
        }}>
        <IconBold />
      </Toggle>,
      <Toggle
        value="italic"
        key="italic"
        size="sm"
        aria-label="Toggle italic"
        pressed={editor.isActive("italic")}
        onPressedChange={() => {
          editor.chain().focus().toggleItalic().run()
        }}>
        <IconItalic />
      </Toggle>,
      <Toggle
        value="underline"
        key="underline"
        size="sm"
        aria-label="Toggle underline"
        pressed={editor.isActive("underline")}
        onPressedChange={() => {
          editor.chain().focus().toggleUnderline().run()
        }}>
        <IconUnderline />
      </Toggle>,
      <Toggle
        value="strikethrough"
        key="strikethrough"
        size="sm"
        aria-label="Toggle strikethrough"
        pressed={editor.isActive("strike")}
        onPressedChange={() => {
          editor.chain().focus().toggleStrike().run()
        }}>
        <IconStrikethrough />
      </Toggle>,
      <ColorPicker key="fontColor" />,
    ],
    [
      <LinkDialog key="link" />,
      <ImagePicker key="image" />,
      <Toggle
        value="table"
        key="table"
        size="sm"
        pressed={false}
        aria-label="Add Table"
        onClick={() => {
          editor.chain().focus().insertTable().run()
        }}>
        <IconTable />
      </Toggle>,
    ],
    [
      /* <Toggle
      value="code"
      key="code"
      aria-label="Toggle code"
      pressed={editor.isActive("code")}
      onPressedChange={() => {
        editor.chain().focus().toggleCode().run()
      }}>
      <CodeIcon />
    </Toggle>, */
      <AlignmentMenu key="alignment" />,
      <SpacingMenu key="spacing" />,
      <Toggle
        value="bullet_list"
        key="bullet_list"
        size="sm"
        aria-label="Toggle Bullet List"
        pressed={editor.isActive("bulletList")}
        onPressedChange={() => {
          editor.chain().focus().toggleBulletList().run()
        }}>
        <IconList />
      </Toggle>,
      <Toggle
        value="ordered_list"
        key="ordered_list"
        size="sm"
        aria-label="Toggle Ordered List"
        pressed={editor.isActive("orderedList")}
        onPressedChange={() => {
          editor.chain().focus().toggleOrderedList().run()
        }}>
        <IconListNumbers />
      </Toggle>,

      <Toggle
        size="sm"
        value="clear_formatting"
        key="clear_formatting"
        pressed={false}
        aria-label="Clear Formatting"
        onClick={() => {
          editor.chain().focus().unsetAllMarks().run()
        }}>
        <IconClearFormatting />
      </Toggle>,
      // <CheckFeatureFlag key="generate" eligibleRoles={["developer"]}>
      //   <Generate />
      // </CheckFeatureFlag>,
      // <PromptFieldButton key="promptField" />,
    ],
  ]
  const [difference, setDifference] = useState(controlGroups.length)

  useLayoutEffect(() => {
    const toolbar = toolbarRef.current
    // IntersectionObserver to know when a toolbar button is no longer visible on screen
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          let idx = Array.prototype.indexOf.call(toolbar?.children, entry.target)
          if (idx === -1) {
            continue
          }
          if (!(entry.target instanceof HTMLElement)) {
            continue
          }

          if (entry.intersectionRatio <= 0.9) {
            setDifference((diff) => Math.min(diff, idx))
            entry.target.style.opacity = "0"
            entry.target.style.pointerEvents = "none"
          } else {
            setDifference((diff) => Math.max(diff, idx))
            entry.target.style = ""
          }
        }
      },
      {
        root: toolbar,
        threshold: Array.from({ length: 10 })
          .fill(null)
          .map((_, idx) => idx / 10),
      },
    )

    for (let idx = 0; idx < (toolbar?.children.length ?? 0); idx++) {
      const element = toolbarRef.current!.children[idx]
      observer.observe(element)
    }
    return () => {
      for (let idx = 0; idx < (toolbar?.children.length ?? 0); idx++) {
        const element = toolbar!.children[idx]
        observer.unobserve(element)
      }
      observer.disconnect()
    }
  }, [])

  if (!editor) {
    return null // Or a loading state
  }

  return (
    <ToggleGroup
      size="sm"
      type="single"
      className="flex !justify-start px-2 bg-white h-auto min-h-10 w-full items-center gap-x-1 border-b">
      <div className="flex flex-nowrap gap-x-1 overflow-hidden items-center shrink" ref={toolbarRef}>
        {controlGroups.map((group, idx) => (
          <div className="flex gap-x-1 items-center" key={idx}>
            {group}
            {idx !== controlGroups.length - 1 && <Separator className="bg-neutral-300 h-6" orientation="vertical" />}
          </div>
        ))}
      </div>
      {difference < controlGroups.length && (
        <MoreMenu>
          <div className="flex flex-wrap gap-2">
            {controlGroups.slice(difference).map((group, idx) => (
              <div className="flex gap-1 items-center" key={`more-${idx}`}>
                {group}
              </div>
            ))}
          </div>
        </MoreMenu>
      )}
    </ToggleGroup>
  )
}
