import { useTabStore, type Tab, type WorkspaceMode } from "@/stores/workspace-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"

import { NEW_DOCUMENT_ID } from "@/lib/constants"

type WorkspaceUrlOptions = {
  documentId?: string | null // specific ID, null = new document, undefined = use current/recent
  chatId?: string | null // specific ID, null = new chat, undefined = use current/recent
  mode?: WorkspaceMode // specific mode, null = use default, undefined = use current/recent
}

export default function useWorkspace() {
  const { tabs, currentTab, setDocumentMeta, setCurrentTab, setTabs } = useTabStore((store) => store)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const getWorkspaceUrl = (options: WorkspaceUrlOptions = {}): string => {
    const params = new URLSearchParams()

    if (options.documentId === null) {
      // new document
    } else if (options.documentId) {
      params.set("documentId", options.documentId)
    } else if (options.documentId === undefined) {
      // Use current/recent documentId (default behavior)
      const { currentTab, tabs } = useTabStore.getState()
      if (currentTab?.documentId) {
        params.set("documentId", currentTab.documentId)
      } else if (tabs.length > 0 && tabs[0]?.documentId) {
        console.log("THIS SHOULDN'T HAPPEN! ", currentTab, tabs)
        params.set("documentId", tabs[0].documentId)
      }
    }

    if (options.chatId === null) {
      // new chat
    } else if (options.chatId) {
      params.set("chatId", options.chatId)
    } else if (options.chatId === undefined) {
      // Use current URL chatId or recent chatId (default behavior)
      const currentChatId = searchParams.get("chatId")
      if (currentChatId) {
        params.set("chatId", currentChatId)
      } else {
        const { currentChatId } = useTabStore.getState()
        if (currentChatId) {
          params.set("chatId", currentChatId)
        }
      }
    }

    if (options.mode === null) {
      params.set("mode", "both")
    } else if (options.mode) {
      const { currentMode } = useTabStore.getState()
      if (currentMode && currentMode !== options.mode) {
        params.set("mode", "both")
      } else {
        params.set("mode", options.mode)
      }
    } else if (options.mode === undefined) {
      // Use current URL mode or recent mode (default behavior)
      const currentMode = searchParams.get("mode")
      if (currentMode) {
        params.set("mode", currentMode)
      } else {
        const { currentMode } = useTabStore.getState()
        params.set("mode", currentMode || "both")
      }
    }

    return `/workspace?${params.toString()}`
  }

  function navigateWorkspace(options: WorkspaceUrlOptions, replace: boolean = false) {
    const url = getWorkspaceUrl(options)
    navigate(url, { replace })
  }

  /**
   * Creates a new empty document tab without creating the document in the DB
   */
  function openNewTab(mode: WorkspaceMode = "editor") {
    const tab = { id: crypto.randomUUID(), documentId: undefined }
    setTabs(tabs.concat([tab]))
    switchTab(tab, mode)
  }

  async function openById(documentId: string, mode: WorkspaceMode = "editor") {
    try {
      let tab = tabs.find((tab) => tab.documentId === documentId)
      if (!tab) {
        tab = {
          id: crypto.randomUUID(),
          documentId,
        }
        setTabs(tabs.concat([tab]))
      }
      switchTab(tab, mode)
    } catch (error) {
      console.error("Failed to fetch document metadata:", error)
      // Fallback: open new tab
      openNewTab(mode)
      toast.error("Failed to fetch document!")
    }
  }

  async function openInPlace(documentId: string) {
    try {
      setDocumentMeta(documentId, undefined)
      navigateWorkspace({ documentId }, true)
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
        navigateWorkspace({ documentId: null }, true)
      }
    }
    setTabs(tabs.filter((t) => t !== tab))
  }

  function closeAll() {
    setTabs([])
    setCurrentTab(undefined)
  }

  function switchTab(tab: Tab, mode?: WorkspaceMode) {
    setCurrentTab(tab)
    const documentId = tab.documentId ? tab.documentId : null
    const shouldReplace = location.pathname === "/workspace"
    navigateWorkspace({ documentId, mode }, shouldReplace)
  }

  function closeOther(tab: Tab) {
    setCurrentTab(tab)
    switchTab(tab)
    setTabs([tab])
  }

  function openOrSwitchTab(document_id: string, mode: WorkspaceMode = "editor") {
    // 1. New document case (when document_id is NEW_DOCUMENT_ID or falsy)
    if (!document_id || document_id === NEW_DOCUMENT_ID) {
      // If current tab is already a new document, just switch to it
      if (currentTab && !currentTab.documentId) {
        return switchTab(currentTab)
      }
      // Otherwise open a new tab
      return openNewTab(mode)
    }

    // 2. Existing document case
    if (currentTab && currentTab.documentId === document_id) {
      return switchTab(currentTab)
    }
    const tab = tabs.find((tab) => tab.documentId === document_id)
    if (tab) {
      switchTab(tab)
    } else {
      openById(document_id, mode)
    }
  }

  return {
    getWorkspaceUrl,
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
