import { useRef, useState } from "react"
import { useChat } from "@/hooks/use-chat"
import { MessageSquare, X } from "lucide-react"

import ChatSection from "@/components/chat/ChatSection"
import { Button } from "@/components/ui/button"

export default function ChatSidebar({ isOpen, onClose, onOpen, splitPosition, onSplitPositionChange }) {
  const isDragging = useRef(false)

  const [messages, setMessages] = useState(() => {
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
  })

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

    const limitedPosition = Math.min(Math.max(newPosition, 30), 60)
    onSplitPositionChange(limitedPosition)
  }

  const handleMouseUp = () => {
    isDragging.current = false
    document.removeEventListener("mousemove", handleMouseMove)
    document.removeEventListener("mouseup", handleMouseUp)
  }

  return (
    <>
      {isOpen ? (
        <>
          <div style={{ width: `${splitPosition}%` }} className="h-full relative">
            <button
              onClick={onClose}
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
          onClick={onOpen}>
          <MessageSquare className="h-5 w-5" />
        </Button>
      )}
    </>
  )
}
