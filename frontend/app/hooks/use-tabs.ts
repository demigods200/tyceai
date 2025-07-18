import { useTabStore, type Tab } from "@/stores/tab-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"

export default function useTabs() {
  const { tabs, currentTab, replaceTab, setCurrentTab, setTabs } = useTabStore((store) => store)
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

  function openInPlace(url: string) {
    replaceTab(url)
    const params = new URLSearchParams(searchParams)
    updateSearch(url, params, false)
    navigate({ pathname: "/workspace", search: params.toString() })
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

  function updateSearch(url: string | undefined, params: URLSearchParams, switchMode: boolean) {
    if (!params.get("mode")) {
      params.set("mode", "editor")
    } else if (params.get("mode") === "chat" && switchMode) {
      params.set("mode", "both")
    }
    if (url) {
      if (url !== params.get("documentUrl")) {
        params.set("documentUrl", url)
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
      setSearchParams((params) => updateSearch(tab.url, params, switchMode))
    } else {
      const params = new URLSearchParams(searchParams)
      updateSearch(tab.url, params, switchMode)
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
    openInPlace,
    closeTab,
    closeAll,
    closeOther,
    switchTab,
  }
}
