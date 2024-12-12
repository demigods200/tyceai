"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useChat } from "@/hooks/use-chat"
import { useIndexedDB } from "@/hooks/use-indexed-db"
import { S3Folder } from "@/services/uploadService"

import ChatSection from "@/components/chat/ChatSection"

export default function ChatPage() {
  const searchParams = useSearchParams()
  const templateName = searchParams.get("template")
  const [messages, setMessages] = useState([])
  const [attachedFiles, setAttachedFiles] = useState([])
  const { isLoading, error, sendMessage } = useChat({
    messages,
    setMessages,
  })
  const { getFiles, clearFiles } = useIndexedDB()

  useEffect(() => {
    let mounted = true

    const initializeChat = async () => {
      try {
        if (mounted) {
          const files = await getFiles()
          setAttachedFiles(files)

          if (templateName) {
            const templateUrl = `${S3Folder.TEMPLATES}/${templateName}`
            const initialMessage = `I want to generate a contract with a template ${templateName} in url location "${templateUrl}".`

            setMessages([
              {
                role: "user",
                content: initialMessage,
              },
            ])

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
