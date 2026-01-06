import type { DocumentMetadata } from "@/types/s3"
import { create } from "zustand"

export type Tab = {
  id: string
  documentId: string | undefined
  metadata?: DocumentMetadata
  readonly?: boolean
}

export type WorkspaceMode = "chat" | "editor" | "both" | null

export type WorkspaceState = {
  tabs: Tab[]
  currentTab: Tab | undefined
  currentChatId: string | null
  currentMode: WorkspaceMode
  autoApply: boolean
  targetChunk: number | null
}

export type WorkspaceActions = {
  setTabs: (tabs: Tab[]) => void
  setCurrentTab: (tab: Tab | undefined) => void
  setDocumentMeta: (documentId: string | undefined, metadata: DocumentMetadata | undefined) => void
  setCurrentChatId: (chatId: string | null) => void
  setCurrentMode: (mode: WorkspaceMode) => void
  setAutoApply: (autoApply: boolean) => void
  setTargetChunk: (chunk: number | null) => void
}

export type WorkspaceStore = WorkspaceState & WorkspaceActions

const defaultState: WorkspaceState = {
  tabs: [],
  currentTab: undefined,
  currentChatId: null,
  currentMode: null,
  autoApply: typeof window !== "undefined" ? localStorage.getItem("autoApply") !== "false" : true,
  targetChunk: null,
}

export const useWorkspaceStore = create<WorkspaceStore>((set) => ({
  ...defaultState,
  setTabs: (tabs: Tab[]) => set(() => ({ tabs })),
  setCurrentTab: (tab: Tab | undefined) => set(() => ({ currentTab: tab })),
  setDocumentMeta: (documentId: string | undefined, metadata: DocumentMetadata | undefined) =>
    set((store) => {
      // If no current tab, nothing to do
      if (!store.currentTab) return store
      const readonly = metadata?.virtualPath?.startsWith("attachments")

      // If documentId is known, update the tab
      if (documentId) {
        const idx = store.tabs.findIndex((t) => t.documentId === documentId)
        if (idx !== -1) {
          const updated = { ...store.tabs[idx], documentId, metadata, readonly }
          const tabs = store.tabs.map((t, i) => (i === idx ? updated : t))
          const currentTab = store.currentTab.id === updated.id ? updated : store.currentTab
          return { tabs, currentTab }
        }
      }

      // update the current tab that doesn't have documentId (e.g. for brand-new docs without an id yet)
      const updatedCurrent = { ...store.currentTab, documentId, metadata, readonly }
      const tabs = store.tabs.map((t) => (t.id === store.currentTab!.id ? updatedCurrent : t))
      return { currentTab: updatedCurrent, tabs }
    }),
  setCurrentChatId: (chatId: string | null) => set(() => ({ currentChatId: chatId })),
  setCurrentMode: (mode: WorkspaceMode) => set(() => ({ currentMode: mode })),
  setAutoApply: (autoApply: boolean) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("autoApply", String(autoApply))
    }
    return set(() => ({ autoApply }))
  },
  setTargetChunk: (chunk: number | null) => set(() => ({ targetChunk: chunk })),
}))
