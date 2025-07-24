import { getDocumentMetadata } from "@/services/allServices"
import { useTabStore, type Tab } from "@/stores/tab-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"

import { DEFAULT_DOCUMENT_PATH } from "@/lib/constants"

export default function useTabs() {
  const { tabs, currentTab, isLoading, replaceCurrentTab, setCurrentTab, setTabs, setIsLoading } = useTabStore(
    (store) => store,
  )
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  /**
   * Creates a new document tab without creating the document in the DB
   */
  function openNewTab(switchMode = true) {
    const tab = { id: crypto.randomUUID(), documentId: undefined, documentPath: DEFAULT_DOCUMENT_PATH }
    console.log("openNewTab", tab)
    setTabs(tabs.concat([tab]))
    switchTab(tab, switchMode)
    updateSearch(undefined, searchParams, switchMode)
  }

  /**
   * Opens an existing document by fetching its metadata first
   */
  async function openById(documentId: string, switchMode = true) {
    setIsLoading(true)
    try {
      console.log("openById", documentId, switchMode)
      const metadata = await getDocumentMetadata(documentId)

      const tab = {
        id: crypto.randomUUID(),
        documentId,
        documentPath: metadata.virtual_path,
      }

      setTabs(tabs.concat([tab]))
      switchTab(tab, switchMode)
    } catch (error) {
      console.error("Failed to fetch document metadata:", error)
      // Fallback: open new tab
      openNewTab(switchMode)
      toast.error("Failed to fetch document!")
    } finally {
      setIsLoading(false)
    }
  }

  function openInPlace(documentId: string) {
    replaceCurrentTab(documentId)
    setSearchParams((params) => updateSearch(documentId, params, false))
  }

  function closeTab(tab: Tab) {
    console.log("closeTab", tab)
    if (currentTab === tab) {
      const index = tabs.indexOf(tab)
      const prevTab = tabs[index - 1]
      const nextTab = tabs[index + 1]
      if (nextTab) {
        switchTab(nextTab)
      } else if (prevTab) {
        switchTab(prevTab)
      } else {
        setCurrentTab(undefined)
        setSearchParams((params) => {
          params.delete("documentId")
          return params
        })
      }
    }
    setTabs(tabs.filter((t) => t !== tab))
  }

  function closeAll() {
    setTabs([])
    setCurrentTab(undefined)
  }

  function updateSearch(documentId: string | undefined, params: URLSearchParams, switchMode: boolean) {
    console.log("updateSearch()", documentId, params, switchMode)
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
  function switchTab(tab: Tab, switchMode = true) {
    console.log("switchTab", tab)
    setIsLoading(true)
    setCurrentTab(tab)

    if (location.pathname === "/workspace") {
      setSearchParams((params) => updateSearch(tab.documentId, params, switchMode))
    } else {
      const params = new URLSearchParams(searchParams)
      updateSearch(tab.documentId, params, switchMode)
      navigate({ pathname: "/workspace", search: params.toString() })
    }

    // Use setTimeout to ensure search params have updated before setting isLoading to false
    setTimeout(() => {
      setIsLoading(false)
    }, 0)
  }

  function closeOther(tab: Tab) {
    setCurrentTab(tab)
    switchTab(tab)
    setTabs([tab])
  }

  return {
    openNewTab,
    openById,
    openInPlace,
    closeTab,
    closeAll,
    closeOther,
    switchTab,
  }
}
