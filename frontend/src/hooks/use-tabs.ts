import { useEffect, useLayoutEffect } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { flushSync } from "react-dom"
import { create } from "zustand"

type Tab = string

const useTabStore = create<{
  tabs: Tab[]
  currentTab?: Tab
  setTabs: (tabs: Tab[]) => void
  setCurrentTab: (tab: Tab) => void
}>((set) => ({
  tabs: [],
  setTabs: (tabs: Tab[]) => set({ tabs: [...new Set(tabs)] }),
  setCurrentTab: (tab: Tab) => set({ currentTab: tab }),
}))

export default function useTabs() {
  const { tabs, currentTab, setCurrentTab, setTabs } = useTabStore()
  const searchParams = useSearchParams()
  const currentDocument = searchParams.get("documentUrl")
  const pathname = usePathname()
  const router = useRouter()

  useLayoutEffect(() => {
    if (currentDocument) {
      openTab(currentDocument)
    }
  }, [currentDocument])

  function openTab(tab: Tab) {
    setTabs(tabs.concat([tab]))
    switchTab(tab)
  }

  function closeTab(tab: Tab) {
    if (currentTab === tab) {
      const index = tabs.indexOf(tab)
      if (tabs[index - 1]) {
        switchTab(tabs[index - 1])
      } else {
        switchTab(tabs[index + 1])
      }
    }
    setTabs(tabs.filter((t) => t !== tab))
  }

  function closeAll() {
    setTabs([])
  }

  function switchTab(tab: Tab) {
    setCurrentTab(tab)
    const params = new URLSearchParams(searchParams)
    params.set("documentUrl", tab)
    router.replace(pathname + "?" + params.toString())
  }

  return {
    tabs,
    currentTab,
    openTab,
    closeTab,
    closeAll,
    switchTab,
  }
}
