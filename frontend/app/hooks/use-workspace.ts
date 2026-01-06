import { useWorkspaceStore, type Tab, type WorkspaceMode } from "@/stores/workspace-store"
import { useLocation, useNavigate, useSearchParams } from "react-router"

import { NEW_DOCUMENT_ID } from "@/lib/constants"

export default function useWorkspace() {
  const { tabs, currentTab, setDocumentMeta, setCurrentTab, setTabs } = useWorkspaceStore((store) => store)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  type WorkspaceUrlOptions = {
    documentId?: string | null // specific ID, null = new/blank document, undefined = use current/recent
    chatId?: string | null // specific ID, null = new chat, undefined = use current/recent else both
    mode?: WorkspaceMode // specific mode, null = use default "both", undefined = use current/recent
    chunk?: number // chunk index to navigate to
  }

  const getWorkspaceUrl = (options: WorkspaceUrlOptions = {}): string => {
    const params = new URLSearchParams()

    if (options.documentId === null) {
      // new document
    } else if (options.documentId) {
      params.set("documentId", options.documentId)
    } else if (options.documentId === undefined) {
      // Use current/recent documentId (default behavior)
      const { currentTab, tabs } = useWorkspaceStore.getState()
      if (currentTab?.documentId) {
        params.set("documentId", currentTab.documentId)
      } else if (tabs.length > 0 && tabs[0]?.documentId) {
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
        const { currentChatId } = useWorkspaceStore.getState()
        if (currentChatId) {
          params.set("chatId", currentChatId)
        }
      }
    }

    if (options.mode === null) {
      params.set("mode", "both")
    } else if (options.mode) {
      const { currentMode } = useWorkspaceStore.getState()
      if (currentMode && currentMode !== options.mode) {
        params.set("mode", "both")
      } else {
        params.set("mode", options.mode)
      }
    } else if (options.mode === undefined) {
      // Use current URL mode or recent mode (default behavior)
      const currentUrlMode = searchParams.get("mode")
      if (currentUrlMode) {
        params.set("mode", currentUrlMode)
      } else {
        const { currentMode } = useWorkspaceStore.getState()
        params.set("mode", currentMode || "both")
      }
    }

    if (options.chunk !== undefined) {
      params.set("chunk", String(options.chunk))
    }

    return `/workspace?${params.toString()}`
  }

  function navigateWorkspace(options: WorkspaceUrlOptions, replace: boolean = false) {
    const url = getWorkspaceUrl(options)
    navigate(url, { replace })
  }

  type OpenTabOptions = {
    documentId?: string | null
    mode?: WorkspaceMode
    chunk?: number
    inPlace?: boolean
    forceNewTab?: boolean
  }

  /**
   * Opens a document in a tab or navigates to it
   * @param documentId - specific ID, null = new/blank document, undefined = active or blank document
   * @param mode - workspace mode to switch to, undefined = use current mode else "both"
   * @param inPlace - if true, navigate without creating/switching tabs, false = create/switch tabs normally
   * @param forceNewTab - if true, always open a new tab even if the current tab is a new document
   */
  function openTab(options: OpenTabOptions = { inPlace: false, forceNewTab: false }): void {
    const { documentId, mode, chunk, inPlace, forceNewTab } = options

    // Set flash page if chunk is provided (triggers flash in FilePreview)
    if (chunk !== undefined) {
      useWorkspaceStore.getState().setFlashPage(chunk)
    }

    // In-place navigation: do not touch tabs, just replace URL
    if (inPlace && documentId) {
      setDocumentMeta(documentId, undefined)
      navigateWorkspace({ documentId, chunk }, true)
      return
    }

    // New / blank document
    if (!documentId || documentId === NEW_DOCUMENT_ID) {
      // this case: when Apply Edit on same blank document!
      if (!forceNewTab && currentTab && !currentTab.documentId) {
        switchTab(currentTab, mode, chunk)
        return
      }
      const tab: Tab = { id: crypto.randomUUID(), documentId: undefined }
      setTabs(tabs.concat([tab]))
      switchTab(tab, mode, chunk)
      return
    }

    // Existing document
    if (currentTab?.documentId === documentId) {
      switchTab(currentTab, mode, chunk)
      return
    }

    const existing = tabs.find((t) => t.documentId === documentId)
    if (existing) {
      switchTab(existing, mode, chunk)
      return
    }

    const tab: Tab = { id: crypto.randomUUID(), documentId }
    setTabs(tabs.concat([tab]))
    switchTab(tab, mode, chunk)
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

  function switchTab(tab: Tab, mode?: WorkspaceMode, chunk?: number) {
    setCurrentTab(tab)
    const documentId = tab.documentId ? tab.documentId : null
    const shouldReplace = location.pathname === "/workspace"
    navigateWorkspace({ documentId, mode, chunk }, shouldReplace)
  }

  function closeOther(tab: Tab) {
    setCurrentTab(tab)
    switchTab(tab)
    setTabs([tab])
  }

  return {
    getWorkspaceUrl,
    openTab,
    closeTab,
    closeAll,
    closeOther,
    switchTab,
  }
}
