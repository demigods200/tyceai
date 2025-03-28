import { ChatMessage, ChatStore, ToolMessage } from "@/types/chat"
import { create } from "zustand"

export const useChatStore = create<ChatStore>((set, get) => ({
  messages: [],
  isLoading: false,
  error: null,

  setMessages: (messages: ChatMessage[]): void => {
    set({ messages })
    // Persist to sessionStorage
    try {
      sessionStorage.setItem("chatMessages", JSON.stringify(messages))
    } catch (error) {
      console.error("Error saving messages to sessionStorage:", error)
    }
  },

  addMessage: (message: ChatMessage): void => {
    const newMessage: ChatMessage = {
      id: message.id || Date.now().toString(),
      ...message,
    } as ChatMessage

    set((state) => ({
      messages: [...state.messages, newMessage],
    }))
  },

  updateLastMessage: (content: string) => {
    const messages = [...get().messages]
    if (messages.length > 0) {
      messages[messages.length - 1].content = content
      get().setMessages(messages)
    }
  },

  upsertMessage: (newMessage: ChatMessage): void => {
    const exists = get().messages.find((message) => message.id === newMessage.id)
    if (exists) {
      set((state) => ({
        messages: state.messages.map((message) => (message.id === newMessage.id ? newMessage : message)),
      }))
    } else {
      get().addMessage(newMessage)
    }
  },

  addToolMessages: (toolMessages: ToolMessage[]): void => {
    const formattedMessages: ToolMessage[] = toolMessages.map((msg) => ({
      id: msg.id || Date.now().toString(),
      role: "tool" as const,
      content: msg.content || null,
      tool_call_id: msg.tool_call_id!, // Required field for ToolMessage
      name: msg.name || null,
    }))

    set((state) => ({
      messages: [...state.messages, ...formattedMessages],
    }))
  },

  setLoading: (isLoading: boolean): void => set({ isLoading }),
  setError: (error: Error | null): void => set({ error }),
  clearError: (): void => set({ error: null }),
}))
