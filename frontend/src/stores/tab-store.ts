import { create } from "zustand"

export type Tab = { id: string; url: string | undefined }

export type TabState = {
  tabs: Tab[]
  currentTab?: Tab
}

export type TabActions = {
  setTabs: (tabs: Tab[]) => void
  setCurrentTab: (tab: Tab) => void
  replaceTab: (url: string) => void
}

export type TabStore = TabState & TabActions

const defaultState: TabState = {
  tabs: [],
}

export const useTabStore = create<TabStore>((set) => ({
  ...defaultState,
  setTabs: (tabs: Tab[]) => set(() => ({ tabs })),
  setCurrentTab: (tab: Tab) => set(() => ({ currentTab: tab })),
  replaceTab: (url: string) =>
    set((store) => {
      const newTab = { id: store.currentTab?.id, url }
      return { currentTab: newTab, tabs: store.tabs.map((t) => (t.id === store.currentTab.id ? newTab : t)) }
    }),
}))
