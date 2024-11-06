import { useState } from "react"
import { streamChat } from "@/services/chatService"

export function useChat({ messages, setMessages, onResponse } = {}) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  const sendMessage = async (message) => {
    console.log("🚀 Starting sendMessage with:", message)
    setIsLoading(true)
    setError(null)

    const messageId = Date.now().toString()
    console.log("📝 Generated messageId:", messageId)

    const newUserMessage = { role: 'user', content: message, id: `user-${messageId}` }
    console.log("👤 Adding user message:", newUserMessage)
    setMessages(prev => [...prev, newUserMessage])

    let assistantMessage = { 
      role: 'assistant', 
      content: '', 
      id: `assistant-${messageId}` 
    }
    console.log("🤖 Creating initial assistant message:", assistantMessage)
    setMessages(prev => [...prev, assistantMessage])

    let accumulatedContent = ''

    await streamChat({
      message,
      historyId: null,
      onMessage: (data) => {
        console.log("📨 Received chunk data:", data)
        if (data.content) {
          accumulatedContent += data.content
          console.log("📝 Accumulated content:", accumulatedContent)
          
          setMessages(prev => {
            console.log("Current messages before update:", prev)
            const newMessages = [...prev]
            const lastMessage = newMessages[newMessages.length - 1]
            
            if (lastMessage.id === `assistant-${messageId}`) {
              console.log("✏️ Updating last message content")
              lastMessage.content = accumulatedContent
            } else {
              console.warn("⚠️ Message ID mismatch:", {
                expected: `assistant-${messageId}`,
                found: lastMessage.id
              })
            }
            
            console.log("Updated messages:", newMessages)
            return newMessages
          })
          
          onResponse?.(data)
        }
      },
      onError: (errorMessage) => {
        console.error("❌ Error received:", errorMessage)
        setError(errorMessage)
        setMessages(prev => {
          console.log("Removing assistant message due to error")
          return prev.filter(msg => msg.id !== `assistant-${messageId}`)
        })
      },
      onDone: () => {
        console.log("✅ Stream completed")
        setIsLoading(false)
      }
    })
  }

  const clearError = () => {
    console.log("🧹 Clearing error state")
    setError(null)
  }

  return {
    isLoading,
    error,
    sendMessage,
    clearError,
  }
}