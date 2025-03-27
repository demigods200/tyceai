import { useChatStore } from "@/hooks/use-chat-store"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import ky from "ky"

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

export function useChat(chatId) {
  const { isLoading, error, addMessage, updateLastMessage, upsertMessage, setLoading, setError, clearError } =
    useChatStore()

  const sendMessage = async (message, toolChoice = "auto") => {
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
          console.log({ parsedMessage })
          for (const message of parsedMessage) {
            upsertMessage(message)
          }
        } catch (e) {
          console.log("Error: ", e)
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
