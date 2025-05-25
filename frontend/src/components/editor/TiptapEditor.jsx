"use client"

import { EditorProvider } from "@tiptap/react"

import { cn } from "@/lib/utils"
import Toolbar from "./Toolbar"
import TopMenu from "./TopMenu"

import "./editor.css"

import { useRef } from "react"
import { applyUniqueIds } from "@/tiptap/extensions/UniqueID"

import { ContextMenu, ContextMenuTrigger } from "../ui/context-menu"
import BubbleMenu from "./BubbleMenu"
import EditorContextMenu from "./EditorContextMenu"
import Ruler from "./Ruler"
import tiptapExtensions from "./tiptapExtension"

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
        extensions={tiptapExtensions}
        immediatelyRender={false}
        content={content}
        onCreate={(props) => {
          const tr = applyUniqueIds(props.editor.state.tr, props.editor.state.tr.doc)
          if (tr) {
            tr.setMeta("preventSave", true)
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
          <div className="sticky top-0 bg-white z-10 border-b border-neutral-200 w-full flex flex-col items-center">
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
        <BubbleMenu />
      </EditorProvider>
    </div>
  )
}
