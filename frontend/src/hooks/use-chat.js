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
        } catch (e) { }
      },
    ],
  },
})

export function useChat(chatId) {
  const { isLoading, error, addMessage, upsertMessage, setLoading, setError, clearError } = useChatStore()

  const sendMessage = async (message, mode = "chat") => {
    setLoading(true)
    clearError()

    const messageId = Date.now().toString()

    // Add the user message to the conversation history
    addMessage(message)

    const searchParams = new URLSearchParams({ mode })
    const response = await apiClient.post(`chat/${chatId}/send`, { json: message, searchParams })
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await reader.read()
      try {
        const parsedMessages = JSON.parse(decoder.decode(value).trim())
        if (Array.isArray(parsedMessages)) {
          for (const message of parsedMessages) {
            upsertMessage({ id: messageId, ...message })
          }
        } else {
          upsertMessage({ id: messageId, ...parsedMessages })
        }
      } catch (e) {
        console.log(e)
      }
      if (done) {
        break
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
