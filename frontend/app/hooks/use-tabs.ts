import { useTabStore, type Tab } from "@/stores/tab-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"

import { DEFAULT_DOCUMENT_PATH, NEW_DOCUMENT_ID } from "@/lib/constants"

export default function useTabs() {
  const { tabs, currentTab, setDocumentMeta, setCurrentTab, setTabs } = useTabStore((store) => store)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  /**
   * Creates a new empty document tab without creating the document in the DB
   */
  function openNewTab(switchMode = true) {
    const tab = { id: crypto.randomUUID(), documentId: undefined, documentPath: DEFAULT_DOCUMENT_PATH }
    setTabs(tabs.concat([tab]))
    switchTab(tab, switchMode)
  }

  async function openById(documentId: string, switchMode = true) {
    try {
      let tab = tabs.find((tab) => tab.documentId === documentId)
      if (!tab) {
        tab = {
          id: crypto.randomUUID(),
          documentId,
        }
        setTabs(tabs.concat([tab]))
      }
      switchTab(tab, switchMode)
    } catch (error) {
      console.error("Failed to fetch document metadata:", error)
      // Fallback: open new tab
      openNewTab(switchMode)
      toast.error("Failed to fetch document!")
    }
  }

  async function openInPlace(documentId: string) {
    try {
      setDocumentMeta(documentId, undefined)
      setSearchParams((params) => updateSearch(documentId, params, false))
    } catch (error) {
      console.error("Failed to fetch document metadata:", error)
      toast.error("Failed to fetch document!")
    }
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
    params.delete("q")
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
    setCurrentTab(tab)

    if (location.pathname === "/workspace") {
      setSearchParams((params) => updateSearch(tab.documentId, params, switchMode), { replace: true })
    } else {
      const params = new URLSearchParams(searchParams)
      updateSearch(tab.documentId, params, switchMode)
      navigate({ pathname: "/workspace", search: params.toString() })
    }
  }

  function closeOther(tab: Tab) {
    setCurrentTab(tab)
    switchTab(tab)
    setTabs([tab])
  }

  function openOrSwitchTab(document_id: string) {
    // 1. New document case (when document_id is NEW_DOCUMENT_ID or falsy)
    if (!document_id || document_id === NEW_DOCUMENT_ID) {
      // If current tab is already a new document, just switch to it
      if (currentTab && !currentTab.documentId) {
        return switchTab(currentTab)
      }
      // Otherwise open a new tab
      return openNewTab()
    }

    // 2. Existing document case
    if (currentTab && currentTab.documentId === document_id) {
      return switchTab(currentTab)
    }
    const tab = tabs.find((tab) => tab.documentId === document_id)
    if (tab) {
      switchTab(tab)
    } else {
      openById(document_id)
    }
  }

  return {
    openNewTab,
    openById,
    openInPlace,
    closeTab,
    closeAll,
    closeOther,
    switchTab,
    openOrSwitchTab,
  }
}
