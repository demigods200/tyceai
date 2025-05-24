"use client"

import { EditorProvider } from "@tiptap/react"

import Toolbar from "@/components/editor/Toolbar"
import TopMenu from "@/components/editor/TopMenu"
import { cn } from "@/lib/utils"

import "@/components/editor/editor.css"

import { useRef } from "react"
import { applyUniqueIds } from "@/tiptap/extensions/UniqueID"

import BubbleMenu from "@/components/editor/BubbleMenu"
import EditorContextMenu from "@/components/editor/EditorContextMenu"
import Ruler from "@/components/editor/Ruler"
import tiptapExtensions, { readonlyExtension } from "@/components/editor/tiptapExtension"
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"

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

export default function TiptapEditor() {
  let { content, children, className, fileName, onRename, menuActions } = {
    content: "",
    children: undefined,
    className: "",
    fileName: "",
    onRename: () => {},
    menuActions: undefined,
  }

  return (
    <div className="relative max-h-full overflow-y-auto">
      <EditorProvider extensions={readonlyExtension} immediatelyRender={false} content={content}>
        {children}
      </EditorProvider>
    </div>
  )
}
