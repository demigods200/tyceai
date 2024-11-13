"use client"

import { useRef, useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { Spinner } from "@/components/ui/spinner"

const Editor = dynamic(() => import("@tinymce/tinymce-react").then((mod) => mod.Editor), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center">
      <Spinner size={60} />
    </div>
  ),
})

export default function RichTextEditor({ content, onEditorChange, onInit }) {
  const editorRef = useRef(null)
  const initialContentRef = useRef(content)
  const [isContentLoading, setIsContentLoading] = useState(true)

  // Handle initial content loading with delay
  useEffect(() => {
    if (editorRef.current) {
      // Initially set empty content
      editorRef.current.setContent('')
      
      // Load the actual content after 5 seconds
      const timer = setTimeout(() => {
        editorRef.current.setContent(content)
        setIsContentLoading(false)
      }, 5000)

      return () => clearTimeout(timer)
    }
  }, [editorRef.current]) // Only run when editor is initialized

  // Handle subsequent content updates
  useEffect(() => {
    if (!isContentLoading && editorRef.current && content !== editorRef.current.getContent()) {
      editorRef.current.setContent(content)
    }
  }, [content, isContentLoading])

  return (
    <>
      {isContentLoading && (
        <div className="h-full flex items-center justify-center">
          <Spinner size={60} />
        </div>
      )}
      <Editor
        apiKey={process.env.NEXT_PUBLIC_TINYMCE_API_KEY}
        onInit={(evt, editor) => {
          editorRef.current = editor
          if (onInit) onInit(evt, editor)
        }}
        initialValue={initialContentRef.current}
        onEditorChange={onEditorChange}
        init={{
          height: "100%",
          menubar: true,
          branding: false,
          resize: false,
          content_css: "tinymce-styles.css",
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
            "removeformat | help",
          content_style: "body { font-family:Helvetica,Arial,sans-serif; font-size:14px }",
          setup: (editor) => {
            editor.on("init", () => {
              editor.getContainer().style.height = "100%"
            })
          },
        }}
      />
    </>
  )
}
