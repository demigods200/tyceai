import { useState } from "react"
import { streamChat } from "@/services/chatService"

export function useChat({ messages, setMessages, onResponse } = {}) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  const saveMessages = (updatedMessages) => {
    try {
      sessionStorage.setItem('chatMessages', JSON.stringify(updatedMessages));
    } catch (error) {
      console.error('Error saving messages to sessionStorage:', error);
    }
  };

  const sendMessage = async (message) => {
    console.log("🚀 Starting sendMessage with:", message)
    setIsLoading(true)
    setError(null)

    const messageId = Date.now().toString()
    const newUserMessage = { role: "user", content: message, id: `user-${messageId}` }

    // Update messages with new user message
    const updatedMessages = [...messages, newUserMessage]
    setMessages(updatedMessages)
    saveMessages(updatedMessages)

    let assistantMessage = {
      role: "assistant",
      content: "",
      id: `assistant-${messageId}`,
    }
    setMessages((prev) => [...prev, assistantMessage])

    let accumulatedContent = ""

    // Prepare messages for API by removing 'id' field
    const apiMessages = updatedMessages.map(({ role, content }) => ({ role, content }))

    const chatType = sessionStorage.getItem("chatType")
    await streamChat({
      messages: apiMessages,
      chatType,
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
        setMessages((prev) => prev.filter((msg) => msg.id !== `assistant-${messageId}`))
      },
      onDone: () => {
        setIsLoading(false)
        saveMessages([...updatedMessages, { role: "assistant", content: accumulatedContent }])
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
