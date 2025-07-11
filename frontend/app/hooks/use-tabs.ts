import { useTabStore, type Tab } from "@/stores/tab-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"

export default function useTabs() {
  const { tabs, currentTab, setCurrentTab, setTabs } = useTabStore((store) => store)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  /**
   * @param switchMode decides whether we should change mode to focus editor or not
  by default it's true. We only set it to false when loading initial page
   */
  function openTab(url: string | undefined, switchMode = true) {
    const tab = { id: crypto.randomUUID(), url }
    setTabs(tabs.concat([tab]))
    switchTab(tab, switchMode)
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

  function updateSearch(tab: Tab, params: URLSearchParams, switchMode: boolean) {
    if (!params.get("mode")) {
      params.set("mode", "editor")
    } else if (params.get("mode") === "chat" && switchMode) {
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

  /**
   * @param switchMode decides whether we should change mode to focus editor or not
  by default it's true. We only set it to false when loading initial page
   */
  function switchTab(tab: Tab | string, switchMode = true) {
    if (typeof tab === "string") {
      tab = tabs.find((t) => t.id === tab)!
    }
    if (location.pathname === "/workspace") {
      setSearchParams((params) => updateSearch(tab, params, switchMode))
    } else {
      const params = new URLSearchParams(searchParams)
      updateSearch(tab, params, switchMode)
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
