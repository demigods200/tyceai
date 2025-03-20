import { useLayoutEffect, useRef, useState } from "react"
import { useCurrentEditor } from "@tiptap/react"
import {
  Bold,
  Italic,
  ListIcon,
  ListOrderedIcon,
  Redo2Icon,
  Strikethrough,
  TableIcon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react"

import { CheckFeatureFlag } from "../demo/CheckFeatureFlag"
import { Separator } from "../ui/separator"
import { Toggle } from "../ui/toggle"
import { ToggleGroup } from "../ui/toggle-group"
import { getParamsForEdit, previewEdit } from "./AIEdits"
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
        <Undo2Icon />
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
        <Redo2Icon />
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
        <Bold />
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
        <Italic />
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
        <UnderlineIcon />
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
        <Strikethrough />
      </Toggle>,
      <ColorPicker key="fontColor" />,
    ],
    [<ImagePicker key="image" />],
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
      /* <Toggle
      value="clear_formatting"
      key="clear_formatting"
      pressed={false}
      aria-label="Clear Formatting"
      onClick={() => {
        editor.chain().focus().unsetAllMarks().run()
      }}>
      <RemoveFormattingIcon />
    </Toggle>, */
      <Toggle
        value="unordered_list"
        key="unordered_list"
        size="sm"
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
        size="sm"
        aria-label="Toggle Ordered List"
        pressed={editor.isActive("orderedList")}
        onPressedChange={() => {
          editor.chain().focus().toggleOrderedList().run()
        }}>
        <ListOrderedIcon />
      </Toggle>,
      <AnchorLink key="anchor" />,
      <Toggle
        value="table"
        key="table"
        size="sm"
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
      <Toggle
        value="preview-ai-edits"
        key="preview-ai-edits"
        size="sm"
        aria-label="Toggle Preview AI Edits"
        pressed={false}
        onClick={() => {
          const AIEditOutputs = [
            {
              comment_on_edit:
                "Filling in the effective date as 'January 15, 2025' in the paragraph describing the Statement of Work effective date.",
              edit: {
                content:
                  '<p style="--right-indent: 0.006944444444444444in; --left-indent: 0.006944444444444444in; text-align: left">THIS STATEMENT OF WORK (hereinafter referred to as "SOW") is made and entered into as of January 15, 2025 (hereinafter referred to as "Effective Date") by and between CIBC who is entering this into this SOW for the benefit of its Affiliate (hereinafter referred to as "Customer") and Company ABC (hereinafter referred to as "Supplier").</p>',
                json_pointer: "/content/0/content/2",
                type: "replace",
              },
            },
            // {
            //   'comment_on_edit': "Clarify the effective date format in the terms and conditions section to 'Month DD, YYYY'.",
            //   'edit': {
            //     'content': '<p style="--right-indent: 0.006944444444444444in; --left-indent: 0.006944444444444444in;">This SOW is subject to terms and conditions of the Master Service Agreement and Terms and Conditions below executed between the parties with an effective date of January 15, 2025.<span style="color: #000000; font-family: Times New Roman; font-size: 10pt"> </span></p>',
            //     'json_pointer': '/content/0/content/4',
            //     'type': 'replace'
            //   }
            // }
          ]

          const editParams = getParamsForEdit(editor, AIEditOutputs[0])
          previewEdit(editor, editParams)
          // if (command) {
          //   const { from, to } = command.range
          //   const { content, options } = command
          //   editor.chain().focus(from).deleteRange({from, to}).run()
          //   editor.chain().focus(from).insertContentAt(from, content, options).run()
          // }
        }}>
        <ListIcon />
      </Toggle>,
    ],
  ]
  const [difference, setDifference] = useState(controlGroups.length)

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

          if (entry.intersectionRatio <= 0.9) {
            setDifference((diff) => Math.min(diff, idx))
            entry.target.style.opacity = 0
            entry.target.style.pointerEvents = "none"
          } else {
            setDifference((diff) => Math.max(diff, idx))
            entry.target.style = {}
          }
        }
      },
      { root: toolbar, threshold: new Array(10).fill(null).map((_, idx) => idx / 10) },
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
    <ToggleGroup
      size="sm"
      type="single"
      className="!justify-start p-2 bg-[linear-gradient(0deg,_#EDEDED_0%,_#EDEDED_100%)] border border-white rounded-2xl h-12">
      <div className="flex gap-2 overflow-hidden" ref={toolbarRef}>
        {controlGroups.map((group, idx) => (
          <div className="flex gap-2" key={idx}>
            {group}
            {idx !== controlGroups.length - 1 && <Separator className="bg-neutral-300 h-9" orientation="vertical" />}
          </div>
        ))}
      </div>
      {difference < controlGroups.length - 1 && (
        <MoreMenu>
          <div className="flex flex-wrap gap-2">
            {controlGroups.slice(difference).map((group, idx) => (
              <div className="flex gap-2" key={idx}>
                {group}
                {idx !== controlGroups.slice(difference).length - 1 && (
                  <Separator className="bg-neutral-300 h-9" orientation="vertical" />
                )}
              </div>
            ))}
          </div>
        </MoreMenu>
      )}
    </ToggleGroup>
  )
}
