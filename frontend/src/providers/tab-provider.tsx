"use client"

import { createContext, useContext, useRef, type ReactNode } from "react"
import { createTabStore, type TabStore } from "@/stores/tab-store"
import { useStore } from "zustand"

export type TabStoreApi = ReturnType<typeof createTabStore>

export const TabStoreContext = createContext<TabStoreApi | undefined>(undefined)

export interface TabStoreProviderProps {
  children: ReactNode
}

export const TabStoreProvider = ({ children }: TabStoreProviderProps) => {
  const storeRef = useRef<TabStoreApi | null>(null)
  if (storeRef.current === null) {
    storeRef.current = createTabStore()
  }

  return <TabStoreContext.Provider value={storeRef.current}>{children}</TabStoreContext.Provider>
}

export const useTabStore = <T,>(selector: (store: TabStore) => T): T => {
  const tabStoreContext = useContext(TabStoreContext)

  if (!tabStoreContext) {
    throw new Error(`useTabStore must be used within TabStoreProvider`)
  }

  return useStore(tabStoreContext, selector)
}
