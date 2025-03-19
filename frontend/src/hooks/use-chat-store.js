import { create } from "zustand"

export const useChatStore = create((set, get) => ({
  messages: [],
  isLoading: false,
  error: null,

  setMessages: (messages) => {
    set({ messages })
    // Persist to sessionStorage
    try {
      sessionStorage.setItem("chatMessages", JSON.stringify(messages))
    } catch (error) {
      console.error("Error saving messages to sessionStorage:", error)
    }
  },

  addMessage: (message) => {
    set((state) => ({
      messages: [
        ...state.messages,
        {
          ...message,
          attachments: message.attachments || [],
          attachmentsContent: message.attachmentsContent || [],
        },
      ],
    }))
  },

  updateLastMessage: (content) => {
    const messages = [...get().messages]
    if (messages.length > 0) {
      messages[messages.length - 1].content = content
      get().setMessages(messages)
    }
  },

  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  clearError: () => set({ error: null }),
}))
