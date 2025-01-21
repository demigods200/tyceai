"use client"

import { createContext, use } from "react"
import CustomDocument from "@/tiptap/extensions/Document"
import FontSize from "@/tiptap/extensions/FontSize"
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
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"

import { cn } from "@/lib/utils"
import Toolbar from "./Toolbar"
import TopMenu from "./TopMenu"

const EditorContext = createContext()

export function EditorProvider({ children, content }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      CustomDocument,
      Underline,
      Link,
      Image,
      Color,
      FontFamily,
      FontSize,
      Highlight,
      Superscript,
      Subscript,
      Page,
      ListKeymap,
      Table.configure({
        resizable: true,
      }),
      TextStyle,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      TableRow.configure({
        HTMLAttributes: {
          class: "border border-black",
        },
      }),
      TableHeader.configure({
        HTMLAttributes: {
          class: "border border-black",
        },
      }),
      TableCell.configure({
        HTMLAttributes: {
          class: "border border-black",
        },
      }),
      PromptField,
    ],
    immediatelyRender: false,
    content: content[0] === "{" ? JSON.parse(content) : (content ?? "<section></section>"),
    editorProps: {
      attributes: {
        class: "prose focus:outline-none max-w-full",
      },
    },
  })

  return <EditorContext.Provider value={editor}>{children}</EditorContext.Provider>
}

/**
 * @returns {import("@tiptap/react").Editor}
 */
export function useEditorContext() {
  const context = use(EditorContext)
  if (context === undefined) {
    throw new Error("useEditorContext must be used within an EditorProvider")
  }
  return context
}

function EditorContainer({ className }) {
  const editor = useEditorContext()

  return (
    <div className={cn("bg-neutral-100 max-h-full overflow-scroll", className)}>
      <div className="sticky top-0 left-0 right-0 z-10 bg-white w-full border border-b-neutral-200">
        <TopMenu />
        <Toolbar />
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}

export default function TiptapEditor({ content, children, className }) {
  return (
    <EditorProvider content={content}>
      <EditorContainer className={className} />
      {children}
    </EditorProvider>
  )
}
