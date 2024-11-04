"use client"

import { useState, useRef, useEffect } from "react"
import { Send, Paperclip } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import Image from "next/image"

export default function EditorPage() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState("")
  const [splitPosition, setSplitPosition] = useState(40)
  const isDragging = useRef(false)
  const textareaRef = useRef(null)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [input])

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

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!input.trim()) return

    const newMessage = {
      id: Date.now().toString(),
      content: input,
      sender: "user",
    }

    setMessages((prev) => [...prev, newMessage])
    setInput("")
  }

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  return (
    <div id="split-container" className="flex h-full w-full">
      {/* Chat Section */}
      <div style={{ width: `${splitPosition}%` }} className="h-full">
        <div className="flex flex-col h-full p-4">
          <ScrollArea className="flex-1 mb-4">
            <div className="space-y-4 pb-4">
              {messages.map((message) => (
                <div key={message.id} className="flex items-start gap-3">
                  <Image
                    src={message.sender === "user" ? "/profile-photo.jpeg" : "/assistant-avatar.jpg"}
                    alt={`${message.sender} avatar`}
                    width={32}
                    height={32}
                    className="rounded-full flex-shrink-0"
                  />
                  <div
                    className={cn(
                      "rounded-lg px-4 py-2",
                      "bg-gray-100 dark:bg-gray-800",
                      "break-all whitespace-pre-wrap",
                      "inline-block max-w-full"
                    )}>
                    {message.content}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>

          <div className="pt-4 w-full">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 w-full">
              <div className="flex items-end gap-2">
                <div className="relative flex-1">
                  <Textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Let me know how I can help you..."
                    className="pb-14 resize-none overflow-hidden"
                    rows={1}
                  />
                  <div className="absolute bottom-2 right-2 left-2 flex justify-between bg-background">
                    <Button type="button" size="icon" variant="ghost">
                      <Paperclip className="h-4 w-4" />
                    </Button>
                    <Button type="submit" size="icon" variant="ghost">
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Resizer */}
      <div
        className="w-1 bg-gray-200 hover:bg-gray-300 cursor-col-resize active:bg-gray-400 transition-colors"
        onMouseDown={handleMouseDown}
      />

      {/* Document Section */}
      <div 
        style={{ width: `${100 - splitPosition}%` }} 
        className="h-full bg-gray-100 dark:bg-gray-900 flex flex-col"
      >
        {/* Document Header */}
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-semibold">SOW Contract</h2>
            <span className="px-2 py-1 text-sm bg-gray-200 dark:bg-gray-800 rounded">DRAFT</span>
          </div>
        </div>

        {/* Document Content */}
        <div className="flex-1 overflow-auto px-8 py-4">
          <div className="max-w-[1000px] mx-auto h-full">
            <Image
              src="/sample-sales-agreement.png"
              alt="Document Preview"
              width={1000}
              height={1414} // Assuming A4 proportion
              className="w-full h-auto"
              priority
            />
          </div>
        </div>
      </div>
    </div>
  )
}
