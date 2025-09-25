import { create } from "zustand"

export type WorkspaceState = {
  lastActiveChatId: string | null
  lastActiveMode: "chat" | "editor" | "both" | null
}

export type WorkspaceActions = {
  setLastActiveChatId: (chatId: string | null) => void
  setLastActiveMode: (mode: "chat" | "editor" | "both" | null) => void
}

export type WorkspaceStore = WorkspaceState & WorkspaceActions

const defaultState: WorkspaceState = {
  lastActiveChatId: null,
  lastActiveMode: null,
}

export const useWorkspaceStore = create<WorkspaceStore>((set) => ({
  ...defaultState,
  setLastActiveChatId: (chatId: string | null) => set(() => ({ lastActiveChatId: chatId })),
  setLastActiveMode: (mode: "chat" | "editor" | "both" | null) => set(() => ({ lastActiveMode: mode })),
}))
