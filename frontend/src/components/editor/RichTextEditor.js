"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { uploadFilesToS3 } from "@/services/uploadService"

import { Spinner } from "@/components/ui/spinner"

const Editor = dynamic(() => import("@tinymce/tinymce-react").then((mod) => mod.Editor), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center">
      <Spinner size={50} />
    </div>
  ),
})

export default function RichTextEditor({ documentId }) {
  const editorRef = useRef(null)
  const saveTimeoutRef = useRef(null)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [isDocumentLoading, setIsDocumentLoading] = useState(true)
  const [initialContent, setInitialContent] = useState(null)
  const [documentLoadError, setDocumentLoadError] = useState(null)

  useEffect(() => {
    async function loadDocument() {
      if (!documentId) {
        setIsDocumentLoading(false)
        setDocumentLoadError("No document ID provided")
        return
      }

      setIsDocumentLoading(true)
      setDocumentLoadError(null)

      try {
        const s3Key = documentId
        const documentUrlResponse = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/s3/get-download-url?key=${encodeURIComponent(s3Key)}`,
        )
        if (!documentUrlResponse.ok) {
          throw new Error("Failed to get document URL")
        }
        const { url } = await documentUrlResponse.json()
        const documentResponse = await fetch(url)
        if (!documentResponse.ok) {
          throw new Error("Failed to load document")
        }
        const documentContent = await documentResponse.text()
        setInitialContent(documentContent)
      } catch (error) {
        console.error("Error loading document:", error)
        setDocumentLoadError("Error loading document. Please try again later.")
      } finally {
        setIsDocumentLoading(false)
      }
    }

    loadDocument()
  }, [documentId])

  const handleEditorChange = () => {
    // Don't save if we're still loading or have an error
    if (isDocumentLoading || documentLoadError || !documentId) return

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
    saveTimeoutRef.current = setTimeout(() => {
      const content = editorRef.current.getContent()
      saveDocument(content)
    }, 2000)
  }

  const saveDocument = async (content) => {
    if (!documentId) return

    setIsSaving(true)
    try {
      const fileName = documentId
      const file = new File([content], fileName, { type: "text/html" })

      await uploadFilesToS3(
        [file],
        (fileName, progress) => {
          console.log(`Upload progress: ${progress}%`)
        },
        (fileName) => {
          console.log(`File ${fileName} uploaded successfully`)
          setLastSaved(new Date())
        },
        (error) => {
          console.error("Error saving document:", error)
        },
      )
    } catch (error) {
      // Error handling is already done in the onError callback
    } finally {
      setIsSaving(false)
    }
  }

  if (isDocumentLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Spinner size={50} />
      </div>
    )
  }

  if (documentLoadError) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-red-500">{documentLoadError}</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Document Header */}
      <div className="px-8 pt-4">
        <div className="max-w-[1000px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-semibold">Statement of Work</h2>
            <span className="px-2 py-1 text-sm bg-gray-200 dark:bg-gray-800 rounded">DRAFT</span>
          </div>
          <div className="text-sm text-gray-500">
            {isSaving
              ? "Saving..."
              : lastSaved
                ? `Last saved ${new Date(lastSaved).toLocaleTimeString()}`
                : "Not Saved Yet"}
          </div>
        </div>
      </div>

      {/* Document Content */}
      <div className="flex-1 overflow-auto px-8 py-4 h-full">
        <div className="max-w-[1000px] mx-auto h-full">
          {initialContent !== null && (
            <Editor
              apiKey={process.env.NEXT_PUBLIC_TINYMCE_API_KEY}
              initialValue={initialContent}
              onInit={(evt, editor) => {
                editorRef.current = editor
              }}
              onEditorChange={handleEditorChange}
              // content_css="template.css"
              init={{
                height: "100%",
                menubar: true,
                branding: false,
                resize: false,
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
                save_onsavecallback: () => {
                  saveDocument(editorRef.current.getContent())
                },
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
