import type { DocumentMetadata } from "@/types/s3"
import { create } from "zustand"

export type Tab = {
  id: string
  documentId: string | undefined
  metadata?: DocumentMetadata
}

export type WorkspaceMode = "chat" | "editor" | "both" | null

export type TabState = {
  tabs: Tab[]
  currentTab: Tab | undefined
  currentChatId: string | null
  currentMode: WorkspaceMode
}

export type TabActions = {
  setTabs: (tabs: Tab[]) => void
  setCurrentTab: (tab: Tab | undefined) => void
  setDocumentMeta: (documentId: string | undefined, metadata: DocumentMetadata | undefined) => void
  setCurrentChatId: (chatId: string | null) => void
  setCurrentMode: (mode: WorkspaceMode) => void
  getCurrentTabs: () => Tab[]
}

export type TabStore = TabState & TabActions

const defaultState: TabState = {
  tabs: [],
  currentTab: undefined,
  currentChatId: null,
  currentMode: null,
}

export const useTabStore = create<TabStore>((set, get) => ({
  ...defaultState,
  setTabs: (tabs: Tab[]) => set(() => ({ tabs })),
  setCurrentTab: (tab: Tab | undefined) => set(() => ({ currentTab: tab })),
  setDocumentMeta: (documentId: string | undefined, metadata: DocumentMetadata | undefined) =>
    set((store) => {
      if (!store.currentTab) {
        return store
      }
      const newTab = {
        id: store.currentTab.id,
        documentId,
        metadata,
      }
      return { currentTab: newTab, tabs: store.tabs.map((t) => (t.id === store.currentTab?.id ? newTab : t)) }
    }),
  setCurrentChatId: (chatId: string | null) => set(() => ({ currentChatId: chatId })),
  setCurrentMode: (mode: WorkspaceMode) => set(() => ({ currentMode: mode })),
  getCurrentTabs: () => get().tabs,
}))
