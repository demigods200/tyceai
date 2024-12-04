"use client"

import { useEffect, useRef } from "react"
import dynamic from "next/dynamic"

import { Spinner } from "@/components/ui/spinner"

const Editor = dynamic(() => import("@tinymce/tinymce-react").then((mod) => mod.Editor), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center">
      <Spinner size={50} />
    </div>
  ),
})

export default function RichTextEditor({ content, onEditorChange, onInit, onSave }) {
  const editorRef = useRef(null)
  const saveTimeoutRef = useRef(null)

  // Handle subsequent content updates
  useEffect(() => {
    if (editorRef.current && content !== editorRef.current.getContent()) {
      editorRef.current.setContent(content)
    }
  }, [content])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  const handleEditorChange = (newContent) => {
    // Call the parent's onChange handler
    onEditorChange(newContent)

    // Debounced auto-save
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
    saveTimeoutRef.current = setTimeout(() => {
      onSave?.(newContent)
    }, 2000) // Adjust timeout as needed
  }

  return (
    <Editor
      apiKey={process.env.NEXT_PUBLIC_TINYMCE_API_KEY}
      onInit={(evt, editor) => {
        editorRef.current = editor
        if (onInit) onInit(evt, editor)
      }}
      onEditorChange={handleEditorChange}
      init={{
        height: "100%",
        menubar: true,
        branding: false,
        resize: false,
        content_css: "template.css",
        plugins: [
          "advlist",
          "autolink",
          "lists",
          "link",
          "image",
          "charmap",
          "preview",
          "anchor",
          "searchreplace",
          "visualblocks",
          "code",
          "fullscreen",
          "insertdatetime",
          "media",
          "table",
          "wordcount",
        ],
        toolbar:
          "undo redo | blocks | " +
          "bold italic forecolor | alignleft aligncenter " +
          "alignright alignjustify | bullist numlist outdent indent | " +
          "removeformat | help save",
        content_style: "body { font-family:Helvetica,Arial,sans-serif; font-size:14px }",
        setup: (editor) => {
          editor.on("init", () => {
            editor.getContainer().style.height = "100%"
          })
        },
        save_onsavecallback: () => {
          onSave?.(editorRef.current.getContent())
        },
      }}
    />
  )
}
