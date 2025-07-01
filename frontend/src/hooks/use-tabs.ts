import { useRouter, useSearchParams } from "next/navigation"
import { useTabStore, type Tab } from "@/stores/tab-store"

export default function useTabs() {
  const { tabs, currentTab, setCurrentTab, setTabs } = useTabStore((store) => store)
  const searchParams = useSearchParams()
  const router = useRouter()

  function openTab(url: string) {
    const tab = { id: crypto.randomUUID(), url }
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
      } else if (nextTab) {
        switchTab(nextTab)
      } else if (prevTab) {
        switchTab(prevTab)
      } else {
        const params = new URLSearchParams(searchParams)
        params.delete("documentUrl")
        router.replace("/workspace?" + params.toString())
        setCurrentTab(undefined)
      }
    }
    setTabs(tabs.filter((t) => t !== tab))
  }

  function closeAll() {
    setTabs([])
  }

  function switchTab(tab: Tab | string) {
    if (typeof tab === "string") {
      tab = tabs.find((t) => t.id === tab)
    }
    setCurrentTab(tab)
    const params = new URLSearchParams(searchParams)
    if (!params.get("mode")) {
      params.set("mode", "editor")
    } else if (params.get("mode") === "chat") {
      params.set("mode", "both")
    }
    if (tab.url) {
      if (tab.url !== params.get("documentUrl")) {
        params.set("documentUrl", tab.url)
      }
    } else {
      params.delete("documentUrl")
    }
    if (params.toString() !== searchParams.toString()) {
      router.replace("/workspace?" + params.toString())
    }
  }

  function closeOther(tab: Tab) {
    setCurrentTab(tab)
    switchTab(tab)
    setTabs([tab])
  }

  return {
    openTab,
    closeTab,
    closeAll,
    closeOther,
    switchTab,
  }
}
