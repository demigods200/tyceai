"use client"

import { useState, useEffect } from "react"
import ChatSection from "@/components/chat/ChatSection"
import { useChat } from "@/hooks/use-chat"
import { useIndexedDB } from "@/hooks/use-indexed-db"

export default function ChatPage() {
  const [messages, setMessages] = useState([])
  const [attachedFiles, setAttachedFiles] = useState([])
  const { isLoading, error, sendMessage } = useChat({
    messages,
    setMessages,
  })
  const { getFiles, clearFiles } = useIndexedDB()

  useEffect(() => {
    let mounted = true;

    const initializeChat = async () => {
      const initialMessage = sessionStorage.getItem("initialMessage")
      
      try {
        // Only fetch files if component is still mounted
        if (mounted) {
          const files = await getFiles()
          setAttachedFiles(files)
          
          if (initialMessage) {
            setMessages([
              {
                role: "user",
                content: initialMessage,
              },
            ])
            
            await sendMessage(initialMessage)
            
            sessionStorage.removeItem("initialMessage")
            sessionStorage.removeItem("chatType")
            await clearFiles()
          }
        }
      } catch (error) {
        console.error("Error in chat initialization:", error)
      }
    }

    initializeChat()

    // Cleanup function to prevent memory leaks and state updates on unmounted component
    return () => {
      mounted = false
    }
  }, [])

  return (
    <div className="h-[calc(100vh-4rem)] w-full max-w-3xl mx-auto p-4">
      <ChatSection
        messages={messages}
        attachedFiles={attachedFiles}
        isLoading={isLoading}
        error={error}
        onSendMessage={sendMessage}
        showQuickActions={true}
      />
    </div>
  )
}
