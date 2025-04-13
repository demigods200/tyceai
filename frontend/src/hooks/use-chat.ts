import { useChatStore } from "@/hooks/use-chat-store"
import { ChatMessage } from "@/types/chat"
import { useQueryClient } from "@tanstack/react-query"

import { TOOL_CHOICES } from "@/lib/constants"
import apiClient from "@/lib/ky"

export function useChat(chatId: string) {
  const { isLoading, error, addMessage, setLoading, clearError } = useChatStore()
  const queryClient = useQueryClient()

  // upserts current query data of chat messages
  function upsertMessage(newMessage: ChatMessage) {
    return (oldMessages: ChatMessage[]) => {
      const exists = oldMessages.find((message) => message.id === newMessage.id)
      if (exists) {
        return oldMessages.map((message) => (message.id === newMessage.id ? newMessage : message))
      } else {
        return [...oldMessages, newMessage]
      }
    }
  }

  const sendMessage = async (message: ChatMessage, toolChoice = TOOL_CHOICES.AUTO) => {
    setLoading(true)
    clearError()

    // Add the user message to the conversation history
    addMessage(message)
    // Optimistically update the query cache, handling the case where cache might be empty
    queryClient.setQueryData<ChatMessage[]>(["chat", chatId], (old) => (old ? [...old, message] : [message]))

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
              queryClient.setQueryData<ChatMessage[]>(["chat", chatId], upsertMessage(message))
            }
          } catch (e) {
            console.error("Error parsing message chunk: ", e)
          }
        }
      }

      // update the recent chats list in the Sidebar after first assistant message
      const cachedMessages = queryClient.getQueryData<ChatMessage[]>(["chat", chatId])
      const messageCount = cachedMessages?.length ?? 0
      if (messageCount === 2) {
        setTimeout(async () => {
          await queryClient.invalidateQueries({ queryKey: ["chat", "list"] })
        }, 1000)
      }
    } catch (err) {
      console.error("Error sending message:", err)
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
