import { useEffect, useRef, useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import { renameDocument as renameDocumentService, uploadDocument } from "@/services/allServices"
import { useTabStore, type Tab } from "@/stores/workspace-store"
import type { DocumentMetadata, FileListResponse, FileResponse } from "@/types/s3"
import { useQueryClient } from "@tanstack/react-query"
import { EditorState } from "@tiptap/pm/state"
import { useCurrentEditor, type EditorEvents } from "@tiptap/react"
import ky, { HTTPError } from "ky"
import { useSearchParams } from "react-router"
import { toast } from "sonner"

import { rejectAIEditsInJSON } from "@/lib/aiEditUtils"
import { DEFAULT_DOCUMENT_PATH } from "@/lib/constants"

export default function useDocument() {
  const { editor } = useCurrentEditor()
  const timeoutRef = useRef<NodeJS.Timeout>(null)
  const [isSaving, setIsSaving] = useState(false)
  const queryClient = useQueryClient()

  const setEditorJSONContent = useEditorStore((state) => state.setJSONContent)
  const documentStatus = useEditorStore((state) => state.documentStatus)
  const setDocumentStatus = useEditorStore((state) => state.setDocumentStatus)
  const setEditor = useEditorStore((state) => state.setEditor)
  const clearState = useEditorStore((state) => state.clearState)
  const setDocumentMeta = useTabStore((store) => store.setDocumentMeta)
  const setTabs = useTabStore((store) => store.setTabs)
  const currentTab = useTabStore((store) => store.currentTab)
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
          isIngested: false,
          updatedAt: metadata.updatedAt!,
          createdAt: metadata.createdAt!,
          lastOpenedAt: new Date().toISOString(),
        }

        if (!response) {
          return { documents: [fileObj] }
        }
        const currDoc = response.documents.findIndex((doc) => doc.id === metadata?.id)
        if (currDoc === 0) {
          return response
        }

        if (currDoc === -1) {
          return {
            documents: [fileObj, ...response.documents],
          }
        }

        return {
          documents: [fileObj, ...response.documents.filter((doc) => doc.id !== metadata?.id)],
        }
      },
    )
  }

  const saveDocument = async (contentString: string, documentName?: string) => {
    if (isSaving) return
    setIsSaving(true)
    const { currentTab } = useTabStore.getState() // ensure we get the most up to date state
    const saveInitiatedTabId = currentTab?.id // Capture the tab ID that started this save
    const signal = abortController.current.signal

    try {
      const documentPath = currentTab?.metadata?.virtualPath ?? DEFAULT_DOCUMENT_PATH
      const fileName = documentName || documentPath.split("/").at(-1)!
      const file = new File([contentString], fileName, { type: "application/json" })
      const folderPath = documentPath.split("/").slice(0, -1).join("/")

      const metadata = await uploadDocument(
        file,
        folderPath,
        undefined,
        currentTab?.documentId || undefined,
        "documents",
        false,
        signal,
      )

      // User could have switched tabs while uploadToKnowledgeBase was in progress, so we need currentTab again
      const { currentTab: nowCurrentTab, tabs } = useTabStore.getState()
      queryClient.setQueryData(["metadata", saveInitiatedTabId, metadata.id], () => metadata)

      if (!currentTab?.documentId) {
        updateFileList(metadata)
      }

      // Only update metadata and URL if we're still on the tab that initiated save
      if (nowCurrentTab?.id === saveInitiatedTabId) {
        setDocumentMeta(metadata.id, metadata)
        const params = new URLSearchParams(location.search)
        params.set("documentId", metadata.id)
        setSearchParams(params, { replace: true })
      } else {
        // We switched tabs - update the specific tab that was being saved
        const tabToUpdate = tabs.find((t) => t.id === saveInitiatedTabId)
        if (tabToUpdate) {
          setTabs(tabs.map((t) => (t.id === saveInitiatedTabId ? { ...t, documentId: metadata.id, metadata } : t)))
        }
      }
    } catch (error) {
      console.error(error)
    }
    setIsSaving(false)
  }

  async function loadDocument() {
    setDocumentStatus(undefined)
    const { currentTab } = useTabStore.getState() // ensure we get the most up to date state

    // Only clear editor if we're sure this is a new document (no documentId)
    if (!currentTab?.documentId) {
      editor?.setEditable(true, false)
      editor?.commands.setContent("", true)
      editor?.view.updateState(EditorState.create(editor.state))
      return setDocumentStatus({ status: "loaded" })
    }

    setDocumentStatus({
      status: "loading",
      message: "Loading Document...",
    })

    // If we still don't have metadata, wait for metadata to load...
    if (!currentTab.metadata) {
      return
    }

    let documentContent = ""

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

    // Only set content if we successfully loaded it
    if (editor) {
      editor?.setEditable(!currentTab.readonly, false)
      editor?.commands.setContent(documentContent, false)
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
      await saveDocument(JSON.stringify(rawContent), name)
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
        const { currentTab: nowCurrentTab } = useTabStore.getState()
        if (nowCurrentTab?.id !== editTabId) {
          console.log("Tab changed during auto-save delay, skipping save to prevent corruption")
          return
        }
        if (nowCurrentTab?.documentId !== editDocumentId) {
          console.log("Document ID changed during auto-save delay, skipping save to prevent corruption")
          return
        }

        const contentJSONWithoutEdits = rejectAIEditsInJSON(editor)
        if (contentJSONWithoutEdits) {
          const contentString = JSON.stringify(contentJSONWithoutEdits)
          saveDocument(contentString)
        } else {
          console.warn(`Content without edits resulted in ${contentJSONWithoutEdits}, skipping knowledge base save.`)
        }
      } catch (error) {
        console.error("Error processing content for saving:", error)
        toast.error("Failed to prepare document for saving.")
      }
    }, 2000)

    abortController.current.signal.onabort = () => timeoutRef.current && clearTimeout(timeoutRef.current)
  }

  function onEditorDestroy() {
    console.log("destroying editor")
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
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
    isSaving,
    saveDocument,
    renameDocument,
  }
}
