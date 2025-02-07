"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useChat } from "@/hooks/use-chat"
import { useChatStore } from "@/hooks/use-chat-store"
import { useIndexedDB } from "@/hooks/use-indexed-db"
import { useNavbarTitle } from "@/hooks/use-navbar-title"
import { S3Folder } from "@/services/uploadService"

import ChatSection from "@/components/chat/ChatSection"
import { withSuspense } from "@/components/shared/withSuspense"

function ChatPage() {
  const searchParams = useSearchParams()
  const templateName = searchParams.get("template")
  const { sendMessage } = useChat()
  const { setMessages } = useChatStore()
  const { getFiles, clearFiles } = useIndexedDB()
  const { messages } = useChatStore()
  const { setTitle } = useNavbarTitle()

  // Track initialization due to React's double invocation in development mode
  // which will change zustand's state twice if initialization not checked
  const initializedRef = useRef(false)

  useEffect(() => {
    let mounted = true

    if (initializedRef.current) return
    initializedRef.current = true

    const initializeChat = async () => {
      try {
        if (mounted) {
          const files = await getFiles()

          let initialMessage
          if (templateName) {
            const templateUrl = `${S3Folder.TEMPLATES}/${templateName}`
            initialMessage = {
              role: "user",
              content: `I want to generate a contract with a template ${templateName} in location "${templateUrl}".`,
              attachments: files.map((file) => `${S3Folder.CHAT_UPLOADS}/${file.name}`),
            }
          } else {
            const message = sessionStorage.getItem("initialMessage")
            initialMessage = {
              role: "user",
              content: message ?? "Hi",
              attachments: files.map((file) => `${S3Folder.CHAT_UPLOADS}/${file.name}`),
            }
          }
          setMessages([])
          await sendMessage(initialMessage)
          await clearFiles()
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
    if (templateName) {
      // Remove file extension if present
      const cleanTitle = templateName.replace(/\.[^/.]+$/, "")
      setTitle(`New ${cleanTitle}`)
    }
  }, [templateName])

  useEffect(() => {
    if (messages.length >= 3) {
      setTitle("CIBC Cloud Migration Assessment")
    }
  }, [messages])

  return (
    <div className="h-full w-full max-w-3xl mx-auto">
      <ChatSection onSendMessage={sendMessage} />
    </div>
  )
}

export default withSuspense(ChatPage)
