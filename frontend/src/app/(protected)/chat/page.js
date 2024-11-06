"use client"

import { useState } from "react"
import ChatSection from "@/components/chat/ChatSection"
import { useChat } from "@/hooks/use-chat"

export default function ChatPage() {
  const [messages, setMessages] = useState([])
  const { isLoading, error, sendMessage } = useChat({ 
    messages, 
    setMessages 
  })

  return (
    <div className="h-[calc(100vh-4rem)] w-full max-w-3xl mx-auto p-4">
      <ChatSection 
        messages={messages}
        isLoading={isLoading}
        error={error}
        onSendMessage={sendMessage}
        showQuickActions={true}
      />
    </div>
  )
}
