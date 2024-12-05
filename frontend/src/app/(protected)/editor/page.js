"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { uploadFilesToS3 } from "@/services/uploadService"

import ChatSidebar from "@/components/chat/ChatSidebar"
import RichTextEditor from "@/components/editor/RichTextEditor"

export default function EditorPage() {
  const searchParams = useSearchParams()
  const documentId = searchParams.get("documentId")
  const chatParam = searchParams.get("chat")

  const [isChatOpen, setIsChatOpen] = useState(() => {
    return chatParam !== null ? chatParam === "true" : true
  })

  const [splitPosition, setSplitPosition] = useState(40)

  const [content, setContent] = useState("<p>Loading...</p>")
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)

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
          // Add user-friendly error notification here
        },
      )
    } catch (error) {
      // Error handling is already done in the onError callback
    } finally {
      setIsSaving(false)
    }
  }

  useEffect(() => {
    async function loadDocument() {
      try {
        // If no documentId is provided, load the default template
        const s3Key = documentId || "temp/cibc_digital_pods_sow_wo_css.html"

        // Get presigned URL for the document
        const documentUrlResponse = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/s3/get-download-url?key=${encodeURIComponent(s3Key)}`,
        )
        if (!documentUrlResponse.ok) {
          throw new Error("Failed to get document URL")
        }
        const { url } = await documentUrlResponse.json()

        // Fetch the document content using the presigned URL
        const documentResponse = await fetch(url)
        if (!documentResponse.ok) {
          throw new Error("Failed to load document")
        }
        const documentContent = await documentResponse.text()
        setContent(documentContent)
      } catch (error) {
        console.error("Error loading document:", error)
        setContent("<p>Error loading document. Please try again later.</p>")
      }
    }

    loadDocument()
  }, [documentId])

  return (
    <div id="split-container" className="flex h-full w-full">
      <ChatSidebar
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        onOpen={() => setIsChatOpen(true)}
        splitPosition={splitPosition}
        onSplitPositionChange={setSplitPosition}
      />

      <div
        style={{ width: isChatOpen ? `${100 - splitPosition}%` : "100%" }}
        className="h-full bg-gray-100 dark:bg-gray-900 flex flex-col">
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
            <RichTextEditor
              content={content}
              onEditorChange={(newContent) => setContent(newContent)}
              onSave={saveDocument}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
