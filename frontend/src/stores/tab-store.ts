// src/stores/counter-store.ts
import { createStore } from "zustand/vanilla"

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

export const defaultInitState: TabState = {
  tabs: [],
}

export const createTabStore = (initState: TabState = defaultInitState) => {
  return createStore<TabStore>()((set) => ({
    ...initState,
    setTabs: (tabs: Tab[]) => set(() => ({ tabs })),
    setCurrentTab: (tab: Tab) => set(() => ({ currentTab: tab })),
    replaceTab: (url: string) =>
      set((store) => {
        const newTab = { id: store.currentTab?.id, url }
        return { tabs: store.tabs.map((t) => (t.id === store.currentTab.id ? newTab : t)) }
      }),
  }))
}
