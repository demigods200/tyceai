"use client"

import { useRef, useEffect } from "react"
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

  // Handle external content updates and update tinyMCE's content
  useEffect(() => {
    if (editorRef.current && content !== editorRef.current.getContent()) {
      editorRef.current.setContent(content)
    }
  }, [content])

  return (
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
  )
}
