import { useChatStore } from "@/hooks/use-chat-store"

import { TOOL_CHOICES } from "@/lib/constants"
import apiClient from "@/lib/ky"

export function useChat(chatId) {
  const { isLoading, error, addMessage, updateLastMessage, upsertMessage, setLoading, setError, clearError } =
    useChatStore()

  const sendMessage = async (message, toolChoice = TOOL_CHOICES.AUTO) => {
    setLoading(true)
    clearError()

    // Add the user message to the conversation history
    addMessage(message)

    const response = await apiClient.post(`chat/${chatId}/send`, {
      json: message,
      searchParams: {
        tool_choice: toolChoice,
      },
    })
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    const DELIMITER = "#$%TYCE%$#"

    while (true) {
      const { done, value } = await reader.read()
      if (done || !value) {
        break
      }
      const decodedValue = decoder.decode(value).trim()
      for (let chunk of decodedValue.split(DELIMITER)) {
        if (!chunk.trim()) {
          continue
        }

        try {
          const parsedMessage = JSON.parse(chunk)
          for (const message of parsedMessage) {
            upsertMessage(message)
          }
        } catch (e) {
          console.error("Error: ", e)
        }
      }
    }
    setLoading(false)
  }

  return {
    messages: useChatStore((state) => state.messages),
    isLoading,
    error,
    sendMessage,
    clearError,
  }
}
