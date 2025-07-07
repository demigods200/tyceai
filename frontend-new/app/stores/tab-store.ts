import { create } from "zustand"

export type Tab = { id: string; url: string | undefined }

export type TabState = {
  tabs: Tab[]
  currentTab: Tab | undefined
}

export type TabActions = {
  setTabs: (tabs: Tab[]) => void
  setCurrentTab: (tab: Tab | undefined) => void
  replaceTab: (url: string) => void
}

export type TabStore = TabState & TabActions

const defaultState: TabState = {
  tabs: [],
  currentTab: undefined,
}

export const useTabStore = create<TabStore>((set) => ({
  ...defaultState,
  setTabs: (tabs: Tab[]) => set(() => ({ tabs })),
  setCurrentTab: (tab: Tab | undefined) => set(() => ({ currentTab: tab })),
  replaceTab: (url: string) =>
    set((store) => {
      const newTab = { id: store.currentTab!.id, url }
      return { currentTab: newTab, tabs: store.tabs.map((t) => (t.id === store.currentTab!.id ? newTab : t)) }
    }),
}))
