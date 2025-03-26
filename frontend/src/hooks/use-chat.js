import { useChatStore } from "@/hooks/use-chat-store"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import ky from "ky"

import { TOOL_CHOICES } from "@/lib/constants"

const apiClient = ky.create({
  prefixUrl: process.env.NEXT_PUBLIC_API_URL,
  hooks: {
    beforeRequest: [
      async (request) => {
        try {
          const supabase = createClientComponentClient()
          const session = await supabase.auth.getSession()
          if (!session.data.session) {
            return config
          }
          request.headers.set("Authorization", `Bearer ${session.data.session.access_token}`)
          return request
        } catch (e) {}
      },
    ],
  },
})

const DELIMITER = "#$%TYCE%$#"

export function useChat(chatId) {
  const { isLoading, error, addMessage, updateLastMessage, setLoading, setError, clearError } = useChatStore()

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
    let isFirstChunk = true

    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        break
      }
      try {
        const decodedValue = decoder.decode(value)
        const chunks = decodedValue
          .split(DELIMITER)
          .map((chunk) => chunk.trim())
          .filter((chunk) => chunk !== "")
        console.log("chunks: ", chunks)
        for (const chunk of chunks) {
          const parsedMessage = JSON.parse(chunk)
          console.log("parsedMessage: ", parsedMessage)
          if (parsedMessage.role === "assistant") {
            if (isFirstChunk) {
              // For the first chunk of this assistant message, create a new message
              addMessage({
                role: "assistant",
                content: parsedMessage.content,
                tool_calls: parsedMessage.tool_calls,
                id: Date.now().toString(),
              })
              isFirstChunk = false
            } else {
              // For subsequent chunks of the same assistant message, append to it
              const lastMessageContent =
                useChatStore.getState().messages[useChatStore.getState().messages.length - 1].content
              updateLastMessage(lastMessageContent + parsedMessage.content)
            }
          } else if (Array.isArray(parsedMessage)) {
            // Handle array of tool messages
            for (const toolMessage of parsedMessage) {
              addMessage(toolMessage)
            }
            // Reset isFirstChunk since the next assistant message should be new
            isFirstChunk = true
          } else {
            console.warn("Unexpected message role!")
          }
        }
      } catch (e) {
        console.log("Error: ", e)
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
