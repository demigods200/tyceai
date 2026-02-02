import { useEffect, useRef, useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import { renameDocument as renameDocumentService, uploadDocument } from "@/services/allServices"
import { useWorkspaceStore, type Tab } from "@/stores/workspace-store"
import type { DocumentMetadata, FileListResponse, FileResponse } from "@/types/s3"
import { useQueryClient } from "@tanstack/react-query"
import { EditorState } from "@tiptap/pm/state"
import { useCurrentEditor, type EditorEvents } from "@tiptap/react"
import ky, { HTTPError } from "ky"
import { useSearchParams } from "react-router"
import { toast } from "sonner"

import { DEFAULT_DOCUMENT_PATH } from "@/lib/constants"

export default function useDocument() {
  const { editor } = useCurrentEditor()
  const timeoutRef = useRef<NodeJS.Timeout>(null)
  const [isSaving, setIsSaving] = useState(false)
  const queryClient = useQueryClient()
  const tabContentRef = useRef<Map<string, any>>(new Map())

  const setEditorJSONContent = useEditorStore((state) => state.setJSONContent)
  const documentStatus = useEditorStore((state) => state.documentStatus)
  const setDocumentStatus = useEditorStore((state) => state.setDocumentStatus)
  const setEditor = useEditorStore((state) => state.setEditor)
  const clearState = useEditorStore((state) => state.clearState)
  const setDocumentMeta = useWorkspaceStore((store) => store.setDocumentMeta)
  const setTabs = useWorkspaceStore((store) => store.setTabs)
  const setCurrentTab = useWorkspaceStore((store) => store.setCurrentTab)
  const currentTab = useWorkspaceStore((store) => store.currentTab)
  const abortController = useRef(new AbortController())

  const [_, setSearchParams] = useSearchParams()

  function updateFileList(metadata?: DocumentMetadata) {
    queryClient.setQueryData<FileListResponse>(
      ["documents", "list", { sortBy: "last_opened_at", order: "desc", limit: 100 }],
      (response) => {
        if (!metadata) {
          return response
        }

        const fileObj: FileResponse = {
          id: metadata.id,
          name: metadata.virtualPath.split("/").at(-1)!,
          path: metadata.virtualPath,
          size: 0,
          isFolder: metadata.isFolder,
          updatedAt: metadata.updatedAt!,
          createdAt: metadata.createdAt!,
          lastOpenedAt: new Date().toISOString(),
        }

        if (!response) {
          return { documents: [fileObj], has_more: false }
        }
        const currDoc = response.documents.findIndex((doc) => doc.id === metadata?.id)
        if (currDoc === 0) {
          return response
        }

        if (currDoc === -1) {
          return {
            documents: [fileObj, ...response.documents],
            has_more: response.has_more,
          }
        }

        return {
          documents: [fileObj, ...response.documents.filter((doc) => doc.id !== metadata?.id)],
          has_more: response.has_more,
        }
      },
    )
  }

  const saveDocument = async (contentString: string, tab: Tab, documentName?: string, forceSave: boolean = false) => {
    const capturedTabId = tab.id
    const capturedDocId = tab.documentId

    try {
      if (!forceSave) {
        if (isSaving) return
        setIsSaving(true)
      }

      const documentId = tab?.documentId
      const documentPath = tab?.metadata?.virtualPath ?? DEFAULT_DOCUMENT_PATH
      const fileName = documentName || documentPath.split("/").at(-1)!
      const file = new File([contentString], fileName, { type: "application/json" })
      const folderPath = documentPath.split("/").slice(0, -1).join("/")

      const signal = forceSave ? undefined : abortController.current.signal
      const metadata = await uploadDocument(file, folderPath, undefined, documentId, "documents", false, signal)

      // Guard check: verify the original tab still exists and hasn't changed
      const { currentTab, tabs } = useWorkspaceStore.getState()
      const originalTab = tabs.find((t) => t.id === capturedTabId)

      if (!originalTab) {
        console.log("Original tab was closed during save, aborting metadata update")
        return
      }

      if (originalTab.documentId !== capturedDocId) {
        console.log("Original tab's document changed during save, aborting metadata update")
        return
      }

      // Safe to update - the tab still exists and hasn't changed documents
      // Only update URL and trigger setDocumentMeta if we're still viewing the tab that was saved
      if (currentTab?.id === capturedTabId && currentTab?.documentId === documentId) {
        setDocumentMeta(metadata.id, metadata)
        const params = new URLSearchParams(location.search)
        params.set("documentId", metadata.id)
        setSearchParams(params, { replace: true })
      }

      const tabToUpdate = !documentId
        ? tabs.find((t) => t.id === tab?.id)
        : tabs.find((t) => t.documentId === documentId)

      if (tabToUpdate) {
        setTabs(tabs.map((t) => (tabToUpdate.id === t.id ? { ...t, documentId: metadata.id, metadata } : t)))
        queryClient.setQueryData(["metadata", tabToUpdate.id, metadata.id], () => metadata)
        tabContentRef.current.delete(tabToUpdate.id)
      }
    } catch (error) {
      console.error(error)
    } finally {
      if (!forceSave) {
        setIsSaving(false)
      }
      if (tab && tab.id) {
        tabContentRef.current.delete(tab.id)
      }
    }
  }

  async function loadDocument() {
    setDocumentStatus(undefined)
    const { currentTab } = useWorkspaceStore.getState() // ensure we get the most up to date state
    const capturedTabId = currentTab?.id
    const capturedDocId = currentTab?.documentId

    setDocumentStatus({
      status: "loading",
      message: "Loading Document...",
    })
    if (currentTab && tabContentRef.current.has(currentTab.id)) {
      // Defer to next event loop to avoid blocking UI
      setTimeout(() => {
        // Guard check: verify tab hasn't changed during defer
        const { currentTab: nowCurrentTab } = useWorkspaceStore.getState()
        if (!nowCurrentTab || nowCurrentTab.id !== capturedTabId || nowCurrentTab.documentId !== capturedDocId) {
          console.log("Tab switched during cached content load, aborting")
          return
        }

        editor?.setEditable(!nowCurrentTab.readonly, false)
        const pendingContent = tabContentRef.current.get(nowCurrentTab.id)
        editor?.commands.setContent(pendingContent, { emitUpdate: false })
        setDocumentStatus({ status: "loaded" })
        updateFileList(nowCurrentTab.metadata)
      }, 0)

      return
    }
    // Only clear editor if we're sure this is a new document (no documentId)
    if (!currentTab?.documentId) {
      editor?.setEditable(true, false)
      editor?.commands.setContent("", { emitUpdate: true })
      editor?.view.updateState(EditorState.create(editor.state))
      return setDocumentStatus({ status: "loaded" })
    }

    // If we still don't have metadata, wait for metadata to load...
    if (!currentTab.metadata) {
      return
    }

    let documentContent: Record<string, any> | undefined = undefined

    try {
      const documentResponse = await ky(currentTab.metadata.url, { signal: abortController.current.signal })

      if (documentResponse.ok) {
        documentContent = await documentResponse.json()
      }
    } catch (error) {
      if (error === "editor destroyed") {
        return
      }
      console.error("Error loading document:", error)
      let message = "There was some issue while loading document"
      if (error instanceof HTTPError) {
        if (error.response.status === 404) {
          const fileName = currentTab?.metadata?.virtualPath?.split("/").at(-1)
          message = `Cannot find document ${fileName || currentTab?.documentId}`
        }
      }
      setDocumentStatus({ status: "error", message })
      toast.error(message)
      return // Don't set content on error
    }

    // Guard check: verify tab hasn't changed during network request
    const { currentTab: nowCurrentTab } = useWorkspaceStore.getState()
    if (nowCurrentTab?.id !== capturedTabId || nowCurrentTab?.documentId !== capturedDocId) {
      console.log("Tab switched during document load, aborting content set")
      return
    }

    // Only set content if we successfully loaded it
    if (editor) {
      editor?.setEditable(!currentTab.readonly, false)
      if (documentContent) {
        // HACK: Doc attrs are not loaded directly from JSON. Try to find why.
        const {
          marginTop: top,
          marginBottom: bottom,
          marginLeft: left,
          marginRight: right,
          pageHeight,
          pageWidth,
        } = documentContent.attrs ?? {}
        editor?.chain().setMargin({ top, bottom, left, right }).setPageSize(pageHeight, pageWidth).run()
      }
      editor?.commands.setContent(documentContent ?? {}, { emitUpdate: false })
      editor?.view.updateState(EditorState.create(editor.state))
    }

    setDocumentStatus({ status: "loaded" })
    updateFileList(currentTab.metadata)
  }

  async function runRename(tab: Tab, name: string) {
    if (!tab.metadata) {
      return
    }
    const metadata = structuredClone(tab.metadata)
    const currentVirtualPath = tab.metadata.virtualPath
    const pathParts = currentVirtualPath.split("/")
    pathParts[pathParts.length - 1] = name // Replace the last part (filename) with new name
    const newVirtualPath = pathParts.join("/")
    setDocumentMeta(tab.metadata.id, { ...metadata, virtualPath: newVirtualPath })

    try {
      await renameDocumentService(tab.metadata.id, newVirtualPath)

      // No need to update search params since we're using document IDs
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    } catch (error) {
      console.error("Error renaming document: ", error)
      toast.error("Failed to rename document")
      tab.metadata.virtualPath = newVirtualPath
      setDocumentMeta(tab.metadata.id, metadata)
    }
  }

  async function renameDocument(e: CustomEvent<{ tab: Tab; name: string }>) {
    const { tab, name } = e.detail

    const oldName = tab.metadata?.virtualPath.split("/").at(-1)
    if (oldName === name) {
      return
    }

    if (tab.documentId) {
      await runRename(tab, name)
      return
    }

    try {
      const rawContent = editor?.getJSON()
      await saveDocument(JSON.stringify(rawContent), tab, name)
    } catch (err) {
      toast.error("There was an issue saving new document")
      console.error("There was an issue saving new document:", err)
    }
  }

  function onEditorCreate({ editor }: EditorEvents["create"]) {
    const content = editor.getJSON()
    setEditor(editor)
    setEditorJSONContent(content)
  }

  function onEditorUpdate({ transaction, editor }: EditorEvents["update"]) {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    const rawContent = editor.getJSON()

    setEditor(editor)
    setEditorJSONContent(rawContent)
    const { currentTab } = useWorkspaceStore.getState() // ensure we get the most up to date state

    // Store content in memory so we can use it if user switches back before save completes
    if (currentTab?.id) {
      tabContentRef.current.set(currentTab.id, rawContent)
    }

    if (transaction.getMeta("preventSave")) {
      return
    }

    // Don't auto-save NEW blank documents
    const isNewBlankDocument = !currentTab?.documentId && editor.isEmpty
    if (isNewBlankDocument) {
      return
    }
    // Don't auto-save readonly documents
    if (currentTab?.readonly) {
      return
    }

    // Capture the current tab ID at the time of edit to prevent race conditions
    const editTabId = currentTab?.id
    const editDocumentId = currentTab?.documentId

    timeoutRef.current = setTimeout(() => {
      try {
        const { currentTab: nowCurrentTab } = useWorkspaceStore.getState()
        if (nowCurrentTab?.id !== editTabId) {
          console.log("Tab changed during auto-save delay, skipping save to prevent corruption")
          return
        }
        if (nowCurrentTab?.documentId !== editDocumentId) {
          console.log("Document ID changed during auto-save delay, skipping save to prevent corruption")
          return
        }

        const content = editor.getJSON()
        if (content && nowCurrentTab) {
          const contentString = JSON.stringify(content)
          saveDocument(contentString, nowCurrentTab)
        } else {
          console.warn(`Content without edits resulted in ${content}, skipping knowledge base save.`)
        }
      } catch (error) {
        console.error("Error processing content for saving:", error)
        toast.error("Failed to prepare document for saving.")
      }
    }, 2000)

    abortController.current.signal.onabort = () => timeoutRef.current && clearTimeout(timeoutRef.current)
  }

  function onEditorDestroy() {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
      if (editor && currentTab && !currentTab.readonly) {
        // Resolve the most up-to-date tab state from store to ensure we have the latest documentId
        const { tabs } = useWorkspaceStore.getState()
        const latestTab = tabs.find((t) => t.id === currentTab.id) || currentTab

        const content = editor.getJSON()
        if (content) {
          const contentString = JSON.stringify(content)
          saveDocument(contentString, latestTab, undefined, true)
        } else {
          console.warn(`Content without edits resulted in ${content}, skipping knowledge base save.`)
        }
      }
    }
    abortController.current.abort("editor destroyed")
    clearState()
    abortController.current = new AbortController()
    document.removeEventListener("onrenameend", renameDocument as unknown as EventListener)
    if (editor) {
      editor.off("create", onEditorCreate)
      editor.off("update", onEditorUpdate)
      editor.off("destroy", onEditorDestroy)
    }
  }

  function attachEditorListeners() {
    if (!editor) {
      throw Error("Editor is not initialized")
    }
    onEditorCreate({ editor })
    editor.on("create", onEditorCreate)
    editor.on("update", onEditorUpdate)
    editor.on("destroy", onEditorDestroy)
    document.addEventListener("onrenameend", renameDocument as unknown as EventListener)
  }

  // Initialize editor listeners when tab changes (not when metadata loads)
  // This effect sets up event listeners but doesn't load document content
  useEffect(() => {
    if (!editor) {
      throw Error("Editor is not initialized")
    }
    attachEditorListeners()
    return () => {
      onEditorDestroy()
    }
  }, [currentTab?.id])

  // Load document content when tab or metadata changes
  useEffect(() => {
    if (!editor || !currentTab?.id) {
      return
    }

    loadDocument()
  }, [currentTab?.id, currentTab?.metadata?.id])

  return {
    documentId: currentTab?.documentId,
    documentStatus,
    saveDocument,
    renameDocument,
  }
}
