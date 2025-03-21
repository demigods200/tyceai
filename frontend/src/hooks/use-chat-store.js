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
          attachments_md: message.attachments_md || [],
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

  upsertMessage: (newMessage) => {
    const exists = get().messages.find((message) => message.id === newMessage.id)
    if (exists) {
      set((state) => ({
        messages: state.messages.map((message) => (message.id === newMessage.id ? newMessage : message)),
      }))
    } else {
      get().addMessage(newMessage)
    }
  },

  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  clearError: () => set({ error: null }),
}))
