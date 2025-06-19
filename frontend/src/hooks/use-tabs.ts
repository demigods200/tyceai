import { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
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
  const router = useRouter()

  useEffect(() => {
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
      const prevTab = tabs[index - 1]
      const nextTab = tabs[index + 1]
      if (index === -1) {
        switchTab(tabs.at(-1))
      } else if (prevTab) {
        switchTab(prevTab)
      } else if (nextTab) {
        switchTab(nextTab)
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
    if (!params.get("mode")) {
      params.set("mode", "editor")
    }
    if (tab) {
      params.set("documentUrl", tab)
    } else {
      params.delete("documentUrl")
    }
    router.replace("/workspace?" + params.toString())
  }

  function closeOther(tab: Tab) {
    setCurrentTab(tab)
    setTabs([tab])
  }

  return {
    tabs,
    currentTab,
    openTab,
    closeTab,
    closeAll,
    closeOther,
    switchTab,
  }
}
