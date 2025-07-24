import { create } from "zustand"

export type Tab = {
  id: string
  documentId: string | undefined
  documentPath: string
}

export type TabState = {
  tabs: Tab[]
  currentTab: Tab | undefined
  isLoading: boolean
}

export type TabActions = {
  setTabs: (tabs: Tab[]) => void
  setCurrentTab: (tab: Tab | undefined) => void
  replaceCurrentTab: (documentId: string, newdocumentPath?: string) => void
  setIsLoading: (isLoading: boolean) => void
}

export type TabStore = TabState & TabActions

const defaultState: TabState = {
  tabs: [],
  currentTab: undefined,
  isLoading: false,
}

export const useTabStore = create<TabStore>((set, get) => ({
  ...defaultState,
  setTabs: (tabs: Tab[]) => set(() => ({ tabs })),
  setCurrentTab: (tab: Tab | undefined) => set(() => ({ currentTab: tab })),
  setIsLoading: (isLoading: boolean) => set(() => ({ isLoading })),
  replaceCurrentTab: (documentId: string, newdocumentPath?: string) =>
    set((store) => {
      const newTab = {
        id: store.currentTab!.id,
        documentId,
        documentPath: newdocumentPath || store.currentTab!.documentPath,
      }
      return { currentTab: newTab, tabs: store.tabs.map((t) => (t.id === store.currentTab!.id ? newTab : t)) }
    }),
}))
