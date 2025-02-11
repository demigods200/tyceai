import { useRef } from "react"
import { useChat } from "@/hooks/use-chat"
import { MessageSquare, X } from "lucide-react"

import ChatSection from "@/components/chat/ChatSection"
import { Button } from "@/components/ui/button"

export default function ChatSidebar({ isOpen, onClose, onOpen, splitPosition, onSplitPositionChange }) {
  const isDragging = useRef(false)
  const { isLoading, error, sendMessage } = useChat()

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
              className="absolute top-6 right-6 p-2 bg-white rounded-lg hover:bg-blue-100 border-2 border-gray-200 z-10">
              <X className="h-5 w-5" />
            </button>
            <ChatSection
              containerClassName="h-full"
              showQuickActions={true}
              attachedFiles={[]}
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
          className="fixed left-[calc(var(--sidebar-width-collapsed)+var(--chat-button-offset))] top-[calc(var(--chat-button-offset))] z-10"
          onClick={onOpen}>
          <MessageSquare className="h-5 w-5" />
        </Button>
      )}
    </>
  )
}
