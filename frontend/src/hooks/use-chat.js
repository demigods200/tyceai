import { useChatStore } from "@/hooks/use-chat-store"
import { streamChat } from "@/services/chatService"

export function useChat() {
  const { isLoading, error, addMessage, updateLastMessage, setLoading, setError, clearError } = useChatStore()

  const sendMessage = async (message) => {
    setLoading(true)
    clearError()

    const messageId = Date.now().toString()

    // Add user message
    const userMessage = { role: "user", content: message, id: `user-${messageId}` }
    addMessage(userMessage)

    // Add empty assistant message
    const assistantMessage = { role: "assistant", content: "", id: `assistant-${messageId}` }
    addMessage(assistantMessage)

    // Get the latest messages
    const currentMessages = useChatStore.getState().messages
    // Prepare messages for API
    const apiMessages = currentMessages.map(({ role, content }) => ({ role, content }))

    let accumulatedContent = ""

    await streamChat({
      messages: apiMessages,
      onMessage: (data) => {
        if (data.content) {
          accumulatedContent += data.content
          updateLastMessage(accumulatedContent)
        }
      },
      onError: (errorMessage) => {
        setError(errorMessage)
        // Remove the last assistant message on error
        const newMessages = currentMessages.slice(0, -1)
        useChatStore.getState().setMessages(newMessages)
      },
      onDone: () => setLoading(false),
    })
  }

  return {
    messages: useChatStore((state) => state.messages),
    isLoading,
    error,
    sendMessage,
    clearError,
  }
}
