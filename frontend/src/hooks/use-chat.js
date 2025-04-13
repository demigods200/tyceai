import { useChatStore } from "@/hooks/use-chat-store"
import { useQueryClient } from "@tanstack/react-query"

import { TOOL_CHOICES } from "@/lib/constants"
import apiClient from "@/lib/ky"

export function useChat(chatId) {
  const { isLoading, error, addMessage, updateLastMessage, upsertMessage, setLoading, setError, clearError } =
    useChatStore()
  const queryClient = useQueryClient()

  const sendMessage = async (message, toolChoice = TOOL_CHOICES.AUTO) => {
    setLoading(true)
    clearError()

    // Add the user message to the conversation history
    addMessage(message)

    try {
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
            console.error("Error parsing message chunk: ", e)
          }
        }
      }

      // update the recent chats list in the Sidebar after first assistant message
      const messageCount = useChatStore.getState().messages.length
      if (messageCount === 2) {
        setTimeout(async () => {
          await queryClient.invalidateQueries({ queryKey: ["chat", "list"] })
        }, 1000)
      }
    } catch (err) {
      console.error("Error sending message:", err)
      setError(err.message || "Failed to send message")
    } finally {
      setLoading(false)
    }
  }

  return {
    messages: useChatStore((state) => state.messages),
    isLoading,
    error,
    sendMessage,
    clearError,
  }
}
