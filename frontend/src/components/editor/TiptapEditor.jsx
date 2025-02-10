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

export default function TiptapEditor({ content, children, className }) {
  try {
    content = JSON.parse(content)
  } catch (e) {
    console.log(e)
    console.log("using html mode for content")
  }

  return (
    <EditorProvider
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
          resizable: true,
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
      ]}
      immediatelyRender={false}
      content={content}
      editorProps={{
        attributes: {
          class: "focus:outline-none max-w-full",
        },
      }}
      slotBefore={
        <div className="sticky top-0 left-0 right-0 z-10 bg-white w-full h-min border border-b-neutral-200">
          <TopMenu />
          <Toolbar />
        </div>
      }
      editorContainerProps={{
        className: cn("bg-neutral-100 max-h-full overflow-scroll", className),
      }}>
      {children}
    </EditorProvider>
  )
}
