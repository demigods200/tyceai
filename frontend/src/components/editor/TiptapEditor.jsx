"use client"

import CustomDocument from "@/tiptap/extensions/Document"
import FontSize from "@/tiptap/extensions/FontSize"
import Indentation from "@/tiptap/extensions/Indentation"
import Page from "@/tiptap/extensions/Page"
import PromptField from "@/tiptap/extensions/PromptField"
import Color from "@tiptap/extension-color"
import FontFamily from "@tiptap/extension-font-family"
import Highlight from "@tiptap/extension-highlight"
import Image from "@tiptap/extension-image"
import Link from "@tiptap/extension-link"
import ListKeymap from "@tiptap/extension-list-keymap"
import Subscript from "@tiptap/extension-subscript"
import Superscript from "@tiptap/extension-superscript"
import Table from "@tiptap/extension-table"
import TableCell from "@tiptap/extension-table-cell"
import TableHeader from "@tiptap/extension-table-header"
import TableRow from "@tiptap/extension-table-row"
import TextAlign from "@tiptap/extension-text-align"
import TextStyle from "@tiptap/extension-text-style"
import Underline from "@tiptap/extension-underline"
import { EditorProvider } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"

import { cn } from "@/lib/utils"
import Toolbar from "./Toolbar"
import TopMenu from "./TopMenu"

import "./editor.css"

import ExtendedList from "@/tiptap/extensions/ExtendedList"
import GeneratedNode from "@/tiptap/extensions/GeneratedNode"
import Signature from "@/tiptap/extensions/Signature"

import BubbleMenu from "./BubbleMenu"

export default function TiptapEditor({ content, children, className, fileName, onRename, menuActions }) {
  try {
    if (content) {
      content = JSON.parse(content)
    }
  } catch (e) { }

  return (
    <EditorProvider
      enableContentCheck={false}
      extensions={[
        CustomDocument,
        StarterKit.configure({
          document: false,
        }),
        Underline,
        Link,
        Image,
        Color,
        FontFamily,
        FontSize,
        Indentation.configure({
          types: ["heading", "paragraph", "bulletList", "orderedList"],
        }),
        Highlight,
        Superscript,
        Subscript,
        Page,
        ExtendedList,
        ListKeymap,
        Table.configure({
          resizable: false,
          handleWidth: 20,
        }),
        TextStyle,
        TextAlign.configure({
          defaultAlignment: "left",
          types: ["heading", "paragraph"],
        }),
        TableRow,
        TableHeader,
        TableCell,
        PromptField,
        Signature,
        GeneratedNode.configure({
          types: ["textStyle", "heading", "paragraph", "bulletList", "orderedList", "table"],
        }),
      ]}
      immediatelyRender={false}
      content={content}
      editorProps={{
        attributes: {
          class: "focus:outline-none max-w-full",
          "data-show-generated": true,
        },
      }}
      slotBefore={
        <div className="sticky top-0 bg-neutral-100 z-10 h-min container max-w-min mx-auto">
          <TopMenu fileName={fileName} onRename={onRename} menuActions={menuActions} />
          <Toolbar />
        </div>
      }
      onUpdate={(props) => {
        const isTextUpdate = props.transaction.steps.some((step) => step.jsonID === "replace")
        if (isTextUpdate) {
          const marks = props.editor.state.selection.$anchor.marks()
          const pos = props.editor.state.selection.$anchor.pos
          const node = props.editor.state.doc.nodeAt(pos)

          const generatedMark = marks.find((mark) => mark.type.name === "textStyle" && mark.attrs.generated)

          // FIX: This only works for text nodes right now. update this to support all the nodes
          if (generatedMark && node) {
            const start = pos - node.nodeSize
            const end = pos

            props.editor
              .chain()
              .setTextSelection({ from: start, to: end })
              .setMark("textStyle", { ...generatedMark.attrs, generated: false })
              .setTextSelection({ from: end, to: end })
              .run()

            // TODO: Achieve this using single command later on
            props.editor
              .chain()
              .setNodeSelection(pos)
              .setMark("textStyle", { ...generatedMark.attrs, generated: false })
              .setTextSelection({ from: end, to: end })
              .run()
          }
        }
      }}
      editorContainerProps={{
        className: cn("max-h-full overflow-scroll max-w-full mx-auto", className),
      }}>
      {children}
      <BubbleMenu />
    </EditorProvider>
  )
}
