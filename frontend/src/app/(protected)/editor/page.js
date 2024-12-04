"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useChat } from "@/hooks/use-chat"
import { uploadFileToS3 } from "@/services/uploadService"
import { MessageSquare, X } from "lucide-react"

import ChatSection from "@/components/chat/ChatSection"
import RichTextEditor from "@/components/editor/RichTextEditor"
import { Button } from "@/components/ui/button"

export default function EditorPage() {
  const searchParams = useSearchParams()
  const documentId = searchParams.get("documentId")
  const chatParam = searchParams.get("chat")

  const [isChatOpen, setIsChatOpen] = useState(() => {
    return chatParam !== null ? chatParam === "true" : true
  })

  const [splitPosition, setSplitPosition] = useState(40)
  const isDragging = useRef(false)
  const editorRef = useRef(null)
  const [content, setContent] = useState("<p>Loading...</p>")
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)

  const [messages, setMessages] = useState(() => {
    // Load messages from sessionStorage on initial render
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("chatMessages")
      sessionStorage.removeItem("chatMessages")
      return saved ? JSON.parse(saved) : []
    }
    return []
  })

  const { isLoading, error, sendMessage } = useChat({
    messages,
    setMessages,
    onResponse: (data) => {
      // Only implement if you need to perform specific actions with the response data
      // For example: updating UI elements, triggering animations, etc.
    },
  })

  const saveDocument = async (content) => {
    if (!documentId) return

    setIsSaving(true)
    try {
      const uploadUrlResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/s3/get-upload-url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          file_paths: [documentId],
          content_types: ["text/html"],
        }),
      })

      if (!uploadUrlResponse.ok) {
        const errorData = await uploadUrlResponse.json()
        throw new Error(errorData.detail || "Failed to get upload URL")
      }

      const { urls } = await uploadUrlResponse.json()
      if (!urls || urls.length === 0) {
        throw new Error("No upload URL received")
      }

      const { presigned_url } = urls[0]

      // Use uploadFileToS3 function
      await uploadFileToS3(presigned_url, new Blob([content], { type: "text/html" }), (progress) => {
        console.log(`Upload progress: ${progress}%`)
      })

      setLastSaved(new Date())
    } catch (error) {
      console.error("Error saving document:", error)
      // Add user-friendly error notification here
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

  const handleMouseDown = (e) => {
    isDragging.current = true
    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
  }

  const handleMouseMove = (e) => {
    if (!isDragging.current) return

    const container = document.getElementById("split-container")
    if (!container) return

    const containerRect = container.getBoundingClientRect()
    const newPosition = ((e.clientX - containerRect.left) / containerRect.width) * 100

    // Limit the split position between 30% and 60%
    const limitedPosition = Math.min(Math.max(newPosition, 30), 60)
    setSplitPosition(limitedPosition)
  }

  const handleMouseUp = () => {
    isDragging.current = false
    document.removeEventListener("mousemove", handleMouseMove)
    document.removeEventListener("mouseup", handleMouseUp)
  }

  const handleEditorInit = (evt, editor) => {
    editorRef.current = editor
    if (content !== editor.getContent()) {
      editor.setContent(content)
    }
  }

  return (
    <div id="split-container" className="flex h-full w-full">
      {isChatOpen ? (
        <>
          <div style={{ width: `${splitPosition}%` }} className="h-full relative">
            <button
              onClick={() => setIsChatOpen(false)}
              className="absolute top-2 right-2 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 z-10">
              <X className="h-5 w-5" />
            </button>
            <ChatSection
              containerClassName="h-full p-4"
              showQuickActions={true}
              messages={messages}
              attachedFiles={[]}
              isLoading={isLoading}
              error={error}
              onSendMessage={sendMessage}
            />
          </div>

          <div
            className="w-1 bg-gray-200 hover:bg-gray-300 cursor-col-resize active:bg-gray-400 transition-colors"
            onMouseDown={handleMouseDown}
          />
        </>
      ) : (
        <Button
          variant="outline"
          size="icon"
          className="fixed left-[calc(var(--sidebar-width-collapsed)+var(--chat-button-offset))] top-[calc(var(--navbar-height)+var(--chat-button-offset))] z-10"
          onClick={() => setIsChatOpen(true)}>
          <MessageSquare className="h-5 w-5" />
        </Button>
      )}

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
              {isSaving ? "Saving..." : lastSaved ? `Last saved ${new Date(lastSaved).toLocaleTimeString()}` : null}
            </div>
          </div>
        </div>

        {/* Document Content */}
        <div className="flex-1 overflow-auto px-8 py-4 h-full">
          <div className="max-w-[1000px] mx-auto h-full">
            <RichTextEditor
              content={content}
              onEditorChange={(newContent) => setContent(newContent)}
              onInit={handleEditorInit}
              onSave={saveDocument}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
