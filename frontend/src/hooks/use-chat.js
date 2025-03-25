import { useChatStore } from "@/hooks/use-chat-store"
import apiClient from "@/lib/ky"

export function useChat(chatId) {
  const { isLoading, error, addMessage, upsertMessage, setLoading, setError, clearError } = useChatStore()

  const sendMessage = async (message) => {
    setLoading(true)
    clearError()

    const messageId = Date.now().toString()

    // Add the user message to the conversation history
    addMessage(message)

    const response = await apiClient.post(`chat/${chatId}/send`, { json: message })
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        break
      }
      try {
        const parsedMessages = JSON.parse(decoder.decode(value).trim())
        if (Array.isArray(parsedMessages)) {
          for (const message of parsedMessages) {
            upsertMessage({ id: messageId, ...message })
          }
        } else {
          upsertMessage({ id: messageId, ...parsedMessages })
        }
      } catch (e) { }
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
