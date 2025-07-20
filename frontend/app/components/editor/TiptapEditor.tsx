import { EditorConsumer, EditorContent, EditorContext, useEditor } from "@tiptap/react"

import { cn } from "@/lib/utils"
import Toolbar from "./Toolbar"
import TopMenu from "./TopMenu"

import "./editor.css"

import { useState } from "react"
import { applyUniqueIds } from "@/tiptap/extensions/UniqueID"
import { Slice } from "@tiptap/pm/model"
import { EditorView } from "@tiptap/pm/view"
import DOMPurify from "dompurify"
import { marked } from "marked"

import { ContextMenu, ContextMenuTrigger } from "../ui/context-menu"
import { ScrollArea } from "../ui/scroll-area"
import BubbleMenu from "./BubbleMenu"
import EditorContextMenu from "./EditorContextMenu"
import Ruler from "./Ruler"
import tiptapExtensions from "./tiptapExtension"

const handleDragAndDrop = (view: EditorView, event: DragEvent, _: Slice, moved: boolean) => {
  if (!moved && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length) {
    const files = event.dataTransfer.files
    const coordinates = view.posAtCoords({ left: event.clientX, top: event.clientY })

    if (!coordinates) return false

    Array.from(files).forEach((file) => {
      if (file.type.startsWith("image/")) {
        const reader = new FileReader()
        reader.onload = (e) => {
          try {
            const base64 = e.target?.result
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

export default function TiptapEditor({ children, className }: { children?: React.ReactNode; className?: string }) {
  const editor = useEditor({
    extensions: tiptapExtensions,
    immediatelyRender: false,
    onCreate: (props) => {
      const params = new URLSearchParams(location.search)
      const tr = applyUniqueIds(props.editor.state.tr, props.editor.state.tr.doc)
      if (!params.has("documentUrl")) {
        // only prevent save for unsaved documents
        tr.setMeta("preventSave", true)
      }
      props.editor.view.dispatch(tr)
    },
    editorProps: {
      attributes: {
        class: "focus:outline-hidden max-w-full h-full",
      },
      handlePaste(view, event, _slice) {
        if (!event.clipboardData || event.clipboardData.getData("text/html")) {
          return false
        }
        const markdown = event.clipboardData.getData("text/plain")
        const html = marked(markdown, { async: false })
        const cleanHTML = DOMPurify.sanitize(html)
        return view.pasteHTML(cleanHTML)
      },
      handleDrop: handleDragAndDrop,
    },
  })

  const [contextOpen, setContextOpen] = useState(false)

  if (!editor) {
    return null
  }

  return (
    <div className="@container relative max-h-full bg-[#F6F7F8]">
      <EditorContext.Provider value={{ editor }}>
        <div className="bg-white z-10 border-b border-neutral-200 w-full flex flex-col items-center">
          <TopMenu />
          <Toolbar />
          <Ruler />
        </div>
        <ContextMenu onOpenChange={(open) => setTimeout(() => setContextOpen(open), 2)} modal>
          <ContextMenuTrigger>
            <ScrollArea className="h-[calc(100dvh_-_146px)]">
              <EditorConsumer>
                {({ editor: currentEditor }) => (
                  <EditorContent id="tiptap-editor" editor={currentEditor} className={cn("max-w-full", className)} />
                )}
              </EditorConsumer>
            </ScrollArea>
          </ContextMenuTrigger>
          {contextOpen && <EditorContextMenu />}
        </ContextMenu>
        <BubbleMenu />
        {children}
      </EditorContext.Provider>
    </div>
  )
}
