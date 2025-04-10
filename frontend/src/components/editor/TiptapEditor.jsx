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

import { AIDeletion } from "@/tiptap/extensions/AIEdit/AIDeletion"
import { AIEdit } from "@/tiptap/extensions/AIEdit/AIEdit"
import { AIInsertion } from "@/tiptap/extensions/AIEdit/AIInsertion"
import ExtendedList from "@/tiptap/extensions/ExtendedList"
import GeneratedNode from "@/tiptap/extensions/GeneratedNode"
import Signature from "@/tiptap/extensions/Signature"
import { UniqueID } from "@/tiptap/extensions/UniqueID"

import BubbleMenu from "./BubbleMenu"
import Ruler from "./Ruler"

const handleDragAndDrop = (view, event, slice, moved) => {
  if (!moved && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length) {
    const files = event.dataTransfer.files
    const coordinates = view.posAtCoords({ left: event.clientX, top: event.clientY })

    if (!coordinates) return false

    Array.from(files).forEach((file) => {
      if (file.type.startsWith("image/")) {
        const reader = new FileReader()
        reader.onload = (e) => {
          try {
            const base64 = e.target.result
            const transaction = view.state.tr.insert(
              coordinates.pos,
              view.state.schema.nodes.image.create({ src: base64, title: file.name }),
            )
            view.dispatch(transaction)
          } catch (error) {
            console.error("Error inserting image:", error)
          }
        }
        reader.onerror = () => {
          console.error("Error reading file:", file.name)
        }
        reader.readAsDataURL(file)
      }
    })

    return true
  }
  return false
}

export default function TiptapEditor({ content, children, className, fileName, onRename, menuActions }) {
  try {
    if (content) {
      content = JSON.parse(content)
    }
  } catch (e) {}

  return (
    <EditorProvider
      extensions={[
        CustomDocument,
        StarterKit.configure({
          document: false,
        }),
        Underline,
        Link,
        Image.configure({
          inline: true,
          allowBase64: true,
        }),
        Color,
        FontFamily,
        FontSize,
        Indentation.configure({
          types: ["heading", "paragraph", "bulletList", "orderedList", "listItem"],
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
        AIEdit,
        AIDeletion,
        AIInsertion,
        UniqueID,
      ]}
      immediatelyRender={false}
      content={content}
      editorProps={{
        attributes: {
          class: "focus:outline-hidden max-w-full",
          "data-show-generated": true,
        },
        handleDrop: handleDragAndDrop,
      }}
      slotBefore={
        <div className="sticky top-0 bg-neutral-100 z-10 h-min container max-w-min mx-auto">
          <TopMenu fileName={fileName} onRename={onRename} menuActions={menuActions} />
          <Toolbar />
          <Ruler />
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
        className: cn("max-h-full max-w-full mx-auto overflow-y-auto", className),
      }}>
      {children}
      <BubbleMenu />
    </EditorProvider>
  )
}
