"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useChat } from "@/hooks/use-chat"
import { useChatStore } from "@/hooks/use-chat-store"
import { useIndexedDB } from "@/hooks/use-indexed-db"
import { S3Folder } from "@/services/uploadService"

import ChatSection from "@/components/chat/ChatSection"

export default function ChatPage() {
  const searchParams = useSearchParams()
  const templateName = searchParams.get("template")
  const [attachedFiles, setAttachedFiles] = useState([])
  const { sendMessage } = useChat()
  const { getFiles, clearFiles } = useIndexedDB()

  // Track initialization due to React's double invocation in development mode
  // which will change state zustand's state twice if initialization not checked
  const initializedRef = useRef(false)

  useEffect(() => {
    let mounted = true

    if (initializedRef.current) return
    initializedRef.current = true

    const initializeChat = async () => {
      try {
        if (mounted) {
          const files = await getFiles()
          setAttachedFiles(files)

          // TODO: Clear existing chat messages for now
          useChatStore.getState().setMessages([])

          if (templateName) {
            const templateUrl = `${S3Folder.TEMPLATES}/${templateName}`
            const initialMessage = `I want to generate a contract with a template ${templateName} in URL location "${templateUrl}".`
            await sendMessage(initialMessage)
            await clearFiles()
          }
        }
      } catch (error) {
        console.error("Error in chat initialization:", error)
      }
    }

    initializeChat()

    return () => {
      mounted = false
    }
  }, [templateName])

  return (
    <div className="h-[calc(100vh-4rem)] w-full max-w-3xl mx-auto p-4">
      <ChatSection attachedFiles={attachedFiles} onSendMessage={sendMessage} showQuickActions={true} />
    </div>
  )
}
