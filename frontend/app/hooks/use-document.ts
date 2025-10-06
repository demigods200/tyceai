import { useEffect, useRef, useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import { renameDocument as renameDocumentService, uploadToKnowledgeBase } from "@/services/allServices"
import { useTabStore, type Tab } from "@/stores/workspace-store"
import type { DocumentMetadata, FileListResponse, FileResponse } from "@/types/s3"
import { useQueryClient } from "@tanstack/react-query"
import { EditorState } from "@tiptap/pm/state"
import { useCurrentEditor, type EditorEvents } from "@tiptap/react"
import dayjs from "dayjs"
import ky, { HTTPError } from "ky"
import { useSearchParams } from "react-router"
import { toast } from "sonner"

import { rejectAIEditsInJSON } from "@/lib/aiEditUtils"
import { DEFAULT_DOCUMENT_PATH } from "@/lib/constants"
import useWorkspace from "./use-workspace"

export default function useDocument() {
  const { editor } = useCurrentEditor()
  const timeoutRef = useRef<NodeJS.Timeout>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(0) // seconds ago
  const queryClient = useQueryClient()

  const setEditorJSONContent = useEditorStore((state) => state.setJSONContent)
  const documentStatus = useEditorStore((state) => state.documentStatus)
  const setDocumentStatus = useEditorStore((state) => state.setDocumentStatus)
  const setEditor = useEditorStore((state) => state.setEditor)
  const clearState = useEditorStore((state) => state.clearState)
  const setDocumentMeta = useTabStore((store) => store.setDocumentMeta)
  const currentTab = useTabStore((store) => store.currentTab)
  const { openTab } = useWorkspace()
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

    try {
      const documentPath = currentTab?.metadata?.virtualPath ?? DEFAULT_DOCUMENT_PATH
      const fileName = documentName || documentPath.split("/").at(-1)!
      const file = new File([contentString], fileName, { type: "application/json" })
      const folderPath = documentPath.split("/").slice(0, -1).join("/")

      const metadata = await uploadToKnowledgeBase(
        file,
        folderPath,
        undefined,
        currentTab?.documentId || undefined,
        false,
        abortController.current,
      )
      // set metadata for documentId
      queryClient.setQueryData(["metadata", currentTab?.id, metadata.id], () => metadata)
      if (!currentTab?.documentId) {
        updateFileList(metadata)
      }
      if (currentTab) {
        setDocumentMeta(metadata.id, metadata)
        const params = new URLSearchParams(location.search)
        params.set("documentId", metadata.id)
        setSearchParams(params, { replace: true })
      } else {
        openTab({ documentId: metadata.id })
      }
      setLastSaved(0)
    } catch (error) {
      setDocumentMeta(undefined, undefined)
      console.log(error)
      // Error handling is already done in the onError callback
    }
    setIsSaving(false)
  }

  async function loadDocument() {
    setDocumentStatus(undefined)
    const { currentTab } = useTabStore.getState() // ensure we get the most up to date state

    // Only clear editor if we're sure this is a new document (no documentId)
    if (!currentTab?.documentId) {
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
      setLastSaved(0)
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
      await renameDocumentService(tab.metadata.id, newVirtualPath, abortController.current)
      setLastSaved(0)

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
      toast.error("There was an issue saving the document")
      console.error("There was an issue saving the document:", err)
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

    timeoutRef.current = setTimeout(() => {
      try {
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
    abortController.current.signal.addEventListener("abort", () => clearTimeout(timeoutRef.current ?? undefined), {
      once: true,
    })
  }

  function onEditorDestroy() {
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
    const interval = setInterval(() => {
      setLastSaved((last) => last + 10)
    }, 10_000) // update every 10s
    return () => {
      onEditorDestroy()
      clearInterval(interval)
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
    lastSaved: dayjs.duration(-lastSaved, "seconds").humanize(true),
  }
}
