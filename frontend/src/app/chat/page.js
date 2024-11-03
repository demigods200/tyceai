"use client"

import { useState, useRef, useEffect } from "react"
import { Send, Paperclip } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { SidebarProvider } from "@/components/ui/sidebar"
import Sidebar from "@/components/layout/Sidebar"
import Image from "next/image"

export default function ChatPage() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState("")
  const textareaRef = useRef(null)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [input])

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
    <SidebarProvider>
      <div className="flex h-screen w-screen">
        <Sidebar />

        <div className="flex flex-col h-[calc(100vh-4rem)] w-full max-w-3xl mx-auto p-4">
          {/* Messages Area */}
          <ScrollArea className="flex-1 mb-4">
            <div className="space-y-4 pb-4">
              {messages.map((message) => (
                <div key={message.id} className="flex items-start gap-3">
                  <Image
                    src={
                      message.sender === "user" ? "/profile-photo.jpeg" : "/assistant-avatar.jpg"
                    }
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
                      "inline-block max-w-full",
                    )}>
                    {message.content}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>

          {/* Input Area */}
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

              {/* Quick Actions */}
              <div className="flex gap-2">
                {["RFP", "Pricing", "Marketing", "Contract"].map((action) => (
                  <Button
                    key={action}
                    variant="secondary"
                    className="flex-1"
                    onClick={() => setInput((prev) => `${prev} [${action}] `)}>
                    {action}
                  </Button>
                ))}
              </div>
            </form>
          </div>
        </div>
      </div>
    </SidebarProvider>
  )
}
