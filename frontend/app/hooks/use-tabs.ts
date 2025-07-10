import { useTabStore, type Tab } from "@/stores/tab-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"

export default function useTabs() {
  const { tabs, currentTab, setCurrentTab, setTabs } = useTabStore((store) => store)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  function openTab(url: string | undefined) {
    const tab = { id: crypto.randomUUID(), url }
    setTabs(tabs.concat([tab]))
    switchTab(tab)
  }

  function closeTab(tab: Tab) {
    if (currentTab === tab) {
      const index = tabs.indexOf(tab)
      const prevTab = tabs[index - 1]
      const nextTab = tabs[index + 1]
      if (nextTab) {
        switchTab(nextTab)
      } else if (prevTab) {
        switchTab(prevTab)
      } else {
        setSearchParams((params) => {
          params.delete("documentUrl")
          return params
        })
        setCurrentTab(undefined)
      }
    }
    setTabs(tabs.filter((t) => t !== tab))
  }

  function closeAll() {
    setTabs([])
  }

  function updateSearch(tab: Tab, params: URLSearchParams) {
    if (!params.get("mode")) {
      params.set("mode", "editor")
    } else if (params.get("mode") === "chat" && tabs.length > 1) {
      params.set("mode", "both")
    }
    if (tab.url) {
      if (tab.url !== params.get("documentUrl")) {
        params.set("documentUrl", tab.url)
      }
    } else {
      params.delete("documentUrl")
    }
    return params
  }

  function switchTab(tab: Tab | string) {
    if (typeof tab === "string") {
      tab = tabs.find((t) => t.id === tab)!
    }
    if (location.pathname === "/workspace") {
      setSearchParams((params) => updateSearch(tab, params))
    } else {
      const params = new URLSearchParams(searchParams)
      updateSearch(tab, params)
      navigate({ pathname: "/workspace", search: params.toString() })
    }
    setCurrentTab(tab)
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
