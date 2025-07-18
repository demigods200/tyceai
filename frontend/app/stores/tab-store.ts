import { create } from "zustand"

export type Tab = {
  id: string
  documentId: string | undefined
  documentUrl: string
}

export type TabState = {
  tabs: Tab[]
  currentTab: Tab | undefined
}

export type TabActions = {
  setTabs: (tabs: Tab[]) => void
  setCurrentTab: (tab: Tab | undefined) => void
  replaceTab: (documentId: string, newDocumentUrl?: string) => void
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
  replaceTab: (documentId: string, newDocumentUrl?: string) =>
    set((store) => {
      const newTab = {
        id: store.currentTab!.id,
        documentId,
        documentUrl: newDocumentUrl || store.currentTab!.documentUrl,
      }
      return { currentTab: newTab, tabs: store.tabs.map((t) => (t.id === store.currentTab!.id ? newTab : t)) }
    }),
}))
