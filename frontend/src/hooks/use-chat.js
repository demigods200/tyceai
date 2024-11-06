import { useState } from "react"
import { streamChat } from "@/services/chatService"

export function useChat({ messages, setMessages, onResponse } = {}) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  const sendMessage = async (message) => {
    setIsLoading(true)
    setError(null)

    const messageId = Date.now().toString()
    const newUserMessage = { role: "user", content: message, id: `user-${messageId}` }
    setMessages((prev) => [...prev, newUserMessage])

    let assistantMessage = {
      role: "assistant",
      content: "",
      id: `assistant-${messageId}`,
    }
    setMessages((prev) => [...prev, assistantMessage])

    let accumulatedContent = ""

    await streamChat({
      message,
      historyId: null,
      onMessage: (data) => {
        if (data.content) {
          accumulatedContent += data.content
          setMessages((prev) => {
            const newMessages = [...prev]
            const lastMessage = newMessages[newMessages.length - 1]

            if (lastMessage.id === `assistant-${messageId}`) {
              lastMessage.content = accumulatedContent
            }

            return newMessages
          })

          onResponse?.(data)
        }
      },
      onError: (errorMessage) => {
        setError(errorMessage)
        setMessages((prev) => 
          prev.filter((msg) => msg.id !== `assistant-${messageId}`)
        )
      },
      onDone: () => {
        setIsLoading(false)
      },
    })
  }

  const clearError = () => {
    setError(null)
  }

  return {
    isLoading,
    error,
    sendMessage,
    clearError,
  }
}
