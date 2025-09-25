import { create } from "zustand"

export type ChatState = {
  lastActiveChatId: string | null
  lastActiveMode: "chat" | "editor" | "both" | null
}

export type ChatActions = {
  setLastActiveChatId: (chatId: string | null) => void
  setLastActiveMode: (mode: "chat" | "editor" | "both" | null) => void
}

export type ChatStore = ChatState & ChatActions

const defaultState: ChatState = {
  lastActiveChatId: null,
  lastActiveMode: null,
}

export const useChatStore = create<ChatStore>((set) => ({
  ...defaultState,
  setLastActiveChatId: (chatId: string | null) => set(() => ({ lastActiveChatId: chatId })),
  setLastActiveMode: (mode: "chat" | "editor" | "both" | null) => set(() => ({ lastActiveMode: mode })),
}))
