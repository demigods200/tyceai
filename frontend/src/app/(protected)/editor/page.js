"use client"

import { useState, useRef, useEffect } from "react"
import ChatSection from "@/components/chat/ChatSection"
import { useChat } from "@/hooks/use-chat"
import { X, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import RichTextEditor from "@/components/editor/RichTextEditor"

export default function EditorPage() {
  const [splitPosition, setSplitPosition] = useState(40)
  const [isChatOpen, setIsChatOpen] = useState(true)
  const isDragging = useRef(false)
  const editorRef = useRef(null)
  const [content, setContent] = useState("<p>Loading...</p>")

  const [messages, setMessages] = useState(() => {
    // Load messages from sessionStorage on initial render
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('chatMessages');
      sessionStorage.removeItem('chatMessages');
      return saved ? JSON.parse(saved) : [];
    }
    return [];
  });

  const { isLoading, error, sendMessage } = useChat({
    messages,
    setMessages,
    onResponse: (data) => {
      // Only implement if you need to perform specific actions with the response data
      // For example: updating UI elements, triggering animations, etc.
    },
  })

  useEffect(() => {
    async function loadInitialContent() {
      try {
        const response = await fetch("/cibc_digital_pods_sow_wo_css.html")
        if (!response.ok) {
          throw new Error("Failed to load document")
        }
        const htmlContent = await response.text()
        setContent(htmlContent)
      } catch (error) {
        setContent("<p>Error loading document. Please try again later.</p>")
      }
    }

    loadInitialContent()
  }, [])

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
          className="fixed left-[calc(var(--sidebar-width-collapsed)+var(--chat-button-offset))] top-[calc(var(--navbar-height)+var(--chat-button-offset))] z-50"
          onClick={() => setIsChatOpen(true)}>
          <MessageSquare className="h-5 w-5" />
        </Button>
      )}

      <div
        style={{ width: isChatOpen ? `${100 - splitPosition}%` : "100%" }}
        className="h-full bg-gray-100 dark:bg-gray-900 flex flex-col">
        {/* Document Header */}
        <div className="px-8 py-4">
          <div className="max-w-[1000px] mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h2 className="text-xl font-semibold">Statement of Work</h2>
              <span className="px-2 py-1 text-sm bg-gray-200 dark:bg-gray-800 rounded">DRAFT</span>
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
            />
          </div>
        </div>
      </div>
    </div>
  )
}
