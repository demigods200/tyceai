"use client"

import CustomDocument from "@/tiptap/extensions/Document"
import FontSize from "@/tiptap/extensions/FontSize"
import Indentation from "@/tiptap/extensions/Indentation"
import Page from "@/tiptap/extensions/Page"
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
import { EditorContext, EditorProvider } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"

import { cn } from "@/lib/utils"
import Toolbar from "./Toolbar"
import TopMenu from "./TopMenu"

import "./editor.css"

import { useRef } from "react"
import { AIDeletion } from "@/tiptap/extensions/AIEdit/AIDeletion"
import { AIEdit } from "@/tiptap/extensions/AIEdit/AIEdit"
import { AIInsertion } from "@/tiptap/extensions/AIEdit/AIInsertion"
import ExtendedList from "@/tiptap/extensions/ExtendedList"
import Signature from "@/tiptap/extensions/Signature"
import { applyUniqueIds, UniqueID } from "@/tiptap/extensions/UniqueID"

import { ContextMenu, ContextMenuTrigger } from "../ui/context-menu"
import { ScrollArea } from "../ui/scroll-area"
import BubbleMenu from "./BubbleMenu"
import EditorContextMenu from "./EditorContextMenu"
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
  const ref = useRef(null)
  try {
    if (content) {
      content = JSON.parse(content)
    }
  } catch (e) {}

  return (
    <div
      className="relative max-h-full overflow-y-auto"
      onContextMenu={(ev) => {
        if (!ev.isTrusted) {
          return
        }
        ev.preventDefault()
        // setImmediate will let the cursor change its position and execute the callback after that
        setImmediate(() => {
          const customEvent = new MouseEvent(ev.type, ev)
          ref.current.dispatchEvent(customEvent)
        })
      }}>
      <EditorProvider
        extensions={[
          CustomDocument,
          StarterKit.configure({
            document: false,
          }),
          Underline,
          Link.configure({
            openOnClick: true,
            defaultProtocol: "https",
            protocols: ["http", "https"],
          }),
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
          TextStyle,
          TextAlign.configure({
            defaultAlignment: "left",
            types: ["heading", "paragraph"],
          }),
          Table.configure({
            resizable: true,
            handleWidth: 20,
          }),
          TableRow,
          TableHeader,
          TableCell,
          // PromptField,
          Signature,
          AIEdit,
          AIDeletion,
          AIInsertion,
          UniqueID,
        ]}
        immediatelyRender={false}
        content={content}
        onCreate={(props) => {
          const tr = applyUniqueIds(props.editor.state.tr)
          if (tr) {
            tr.setMeta("preventUpdate", true)
            props.editor.view.dispatch(tr)
          }
        }}
        editorProps={{
          attributes: {
            class: "focus:outline-hidden max-w-full h-full",
          },
          handleDrop: handleDragAndDrop,
          handleDOMEvents: {
            contextmenu(_, ev) {
              if (!ev.isTrusted) {
                return
              }
              ev.preventDefault()
              setImmediate(() => {
                const customEvent = new MouseEvent(ev.type, ev)
                ref.current.dispatchEvent(customEvent)
              })
            },
          },
        }}
        slotBefore={
          <div className="sticky bg-white z-10 border-b border-neutral-200 w-full flex flex-col items-center">
            <TopMenu fileName={fileName} onRename={onRename} menuActions={menuActions} />
            <Toolbar />
            <Ruler />
          </div>
        }
        editorContainerProps={{
          style: {
            scrollbarWidth: "thin",
          },
          className: cn("max-w-full overflow-y-auto", className),
        }}>
        <ContextMenu>
          <ContextMenuTrigger ref={ref}></ContextMenuTrigger>
          <EditorContextMenu />
        </ContextMenu>
        {children}
        {/* <BubbleMenu /> */}
      </EditorProvider>
    </div>
  )
}
