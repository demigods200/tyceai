import type { DocumentMetadata } from "@/types/s3"
import { create } from "zustand"

export type Tab = {
  id: string
  documentId: string | undefined
  metadata?: DocumentMetadata
}

export type TabState = {
  tabs: Tab[]
  currentTab: Tab | undefined
}

export type TabActions = {
  setTabs: (tabs: Tab[]) => void
  setCurrentTab: (tab: Tab | undefined) => void
  setDocumentMeta: (documentId: string | undefined, metadata: DocumentMetadata | undefined) => void
}

export type TabStore = TabState & TabActions

const defaultState: TabState = {
  tabs: [],
  currentTab: undefined,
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
}))
