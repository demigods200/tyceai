"use client"

import { use, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { useChat } from "@/hooks/use-chat"
import { useChatStore } from "@/hooks/use-chat-store"
import { useIndexedDB } from "@/hooks/use-indexed-db"
import { useNavbarTitle } from "@/hooks/use-navbar-title"
import { S3Folder } from "@/services/s3Service"

import ChatSection from "@/components/chat/ChatSection"
import { withSuspense } from "@/components/shared/withSuspense"
import { apiClient } from "@/lib/http"

function ChatPage({ params }) {
  const { chatId } = use(params)
  const searchParams = useSearchParams()
  const templateName = searchParams.get("template")
  const { sendMessage } = useChat()
  const { setMessages } = useChatStore()
  const { getFiles, clearFiles } = useIndexedDB()
  const { messages } = useChatStore()
  const { title, setTitle } = useNavbarTitle()

  // Track initialization due to React's double invocation in development mode
  // which will change zustand's state twice if initialization not checked
  const initializedRef = useRef(false)

  useEffect(() => {
    let mounted = true
    setMessages([])

    if (initializedRef.current) return
    initializedRef.current = true

    const initializeChat = async () => {
      try {
        if (mounted) {
          const files = await getFiles()
          const chatMessages = await apiClient.get(`/chat/${chatId}`)
          if (chatMessages.data.length) {
            setMessages(chatMessages.data)
          } else {
            let initialMessage
            if (templateName) {
              initialMessage = {
                content: `I want to generate a contract.`,
                attachments: files.map((file) => `${S3Folder.CHAT_UPLOADS_ORIGINAL}/${file.name}`),
              }
            } else {
              const message = sessionStorage.getItem("initialMessage")
              initialMessage = {
                content: message ?? "Hi",
                attachments: files.map((file) => `${S3Folder.CHAT_UPLOADS_ORIGINAL}/${file.name}`),
              }
            }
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

  useEffect(() => {
    if (title) return
    if (templateName) {
      // Remove file extension if present
      const cleanTitle = templateName.replace(/\.[^/.]+$/, "")
      setTitle(`New ${cleanTitle}`)
    } else {
      setTitle("New Project") // Set default title
    }
  }, [templateName])

  useEffect(() => {
    if (messages.length >= 3) {
      setTitle("Citibank Data Migration")
    }
  }, [messages])

  return (
    <div className="h-full w-full max-w-4xl mx-auto">
      <ChatSection onSendMessage={sendMessage} />
    </div>
  )
}

export default withSuspense(ChatPage)
