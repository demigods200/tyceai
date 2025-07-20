import { getDocumentMetadata, S3Folder } from "@/services/allServices"
import { useTabStore, type Tab } from "@/stores/tab-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"

import { TyceFile } from "@/lib/fileUtils"

export default function useTabs() {
  const { tabs, currentTab, replaceTab, setCurrentTab, setTabs } = useTabStore((store) => store)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  /**
   * Creates a new document tab without creating the document in the DB
   */
  function openNewTab(switchMode = true) {
    const documentPath = `${S3Folder.DOCUMENTS}/New Document.${TyceFile.Document}`
    const tab = { id: crypto.randomUUID(), documentId: undefined, documentPath }
    setTabs(tabs.concat([tab]))
    switchTab(tab, switchMode)
  }

  /**
   * Opens an existing document tab with known path
   */
  function openTab(documentId: string, documentPath: string, switchMode = true) {
    const tab = { id: crypto.randomUUID(), documentId, documentPath }
    setTabs(tabs.concat([tab]))
    switchTab(tab, switchMode)
  }

  /**
   * Opens an existing document by fetching its metadata first
   */
  async function openById(documentId: string, switchMode = true) {
    try {
      const metadata = await getDocumentMetadata(documentId)
      openTab(documentId, metadata.virtual_path, switchMode)
    } catch (error) {
      console.error("Failed to fetch document metadata:", error)
      // Fallback: open new tab
      openNewTab(switchMode)
      toast.error("Failed to fetch document!")
    }
  }

  function openInPlace(documentId: string) {
    replaceTab(documentId)
    const params = new URLSearchParams(searchParams)
    updateSearch(documentId, params, false)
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

  function updateSearch(documentId: string | undefined, params: URLSearchParams, switchMode: boolean) {
    if (!params.get("mode")) {
      params.set("mode", "editor")
    } else if (params.get("mode") === "chat" && switchMode) {
      params.set("mode", "both")
    }
    if (documentId) {
      if (documentId !== params.get("documentId")) {
        params.set("documentId", documentId)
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
      setSearchParams((params) => updateSearch(tab.documentId, params, switchMode))
    } else {
      const params = new URLSearchParams(searchParams)
      updateSearch(tab.documentId, params, switchMode)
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
    openNewTab,
    openTab,
    openById,
    openInPlace,
    closeTab,
    closeAll,
    closeOther,
    switchTab,
  }
}
