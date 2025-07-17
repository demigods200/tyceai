import { getDocumentMetadata, S3Folder } from "@/services/allServices"
import { useTabStore, type Tab } from "@/stores/tab-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"

import { TyceFile } from "@/lib/fileUtils"

export default function useTabs() {
  const { tabs, currentTab, setCurrentTab, setTabs } = useTabStore((store) => store)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  /**
   * @param switchMode decides whether we should change mode to focus editor or not
   * by default it's true. We only set it to false when loading initial page
   */
  async function openTab(documentId: string | undefined, switchMode = true) {
    let documentUrl = `${S3Folder.DOCUMENTS}/New Document.${TyceFile.Document}`

    // Fetch documentUrl from backend if we have a documentId
    if (documentId) {
      try {
        const metadata = await getDocumentMetadata(documentId)
        documentUrl = metadata.virtual_path
      } catch (error) {
        console.error("Failed to fetch document metadata:", error)
        // Fall back to default documentUrl if fetch fails
      }
    }

    const tab = { id: crypto.randomUUID(), documentId, documentUrl }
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
          params.delete("documentId")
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
    if (tab.documentId) {
      if (tab.documentId !== params.get("documentId")) {
        params.set("documentId", tab.documentId)
      }
    } else {
      params.delete("documentId")
    }
    return params
  }

  /**
   * @param switchMode decides whether we should change mode to focus editor or not
   * by default it's true. We only set it to false when loading initial page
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
