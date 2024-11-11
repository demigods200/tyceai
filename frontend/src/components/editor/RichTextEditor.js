"use client"

import { useRef } from 'react'
import dynamic from 'next/dynamic'
import { Spinner } from '@/components/ui/spinner' // Assuming you have a spinner component

// Dynamically import TinyMCE to avoid SSR issues
const Editor = dynamic(
  () => import('@tinymce/tinymce-react').then(mod => mod.Editor),
  {
    ssr: false,
    loading: () => <div className="h-full flex items-center justify-center"><Spinner size={60}/></div>
  }
)

export default function RichTextEditor({ content, onEditorChange, onInit }) {
  const editorRef = useRef(null)

  return (
    <Editor
      apiKey={process.env.NEXT_PUBLIC_TINYMCE_API_KEY}
      onInit={(evt, editor) => {
        editorRef.current = editor
        if (onInit) onInit(evt, editor)
      }}
      initialValue={content}
      value={content}
      onEditorChange={onEditorChange}
      init={{
        height: "100%",
        menubar: true,
        plugins: [
          'advlist', 'autolink', 'lists', 'link', 'image', 'charmap', 'preview',
          'anchor', 'searchreplace', 'visualblocks', 'code', 'fullscreen',
          'insertdatetime', 'media', 'table', 'help', 'wordcount'
        ],
        toolbar: 'undo redo | blocks | ' +
          'bold italic forecolor | alignleft aligncenter ' +
          'alignright alignjustify | bullist numlist outdent indent | ' +
          'removeformat | help',
        content_style: 'body { font-family:Helvetica,Arial,sans-serif; font-size:14px }',
        setup: (editor) => {
          editor.on('init', () => {
            editor.getContainer().style.height = '100%'
          })
        }
      }}
    />
  )
}