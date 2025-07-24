import { useEffect, useRef, useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import {
  getDocumentDownloadUrl,
  renameDocument as renameDocumentService,
  S3Folder,
  uploadToKnowledgeBase,
} from "@/services/allServices"
import { useTabStore, type Tab } from "@/stores/tab-store"
import { applyUniqueIds } from "@/tiptap/extensions/UniqueID"
import { useQueryClient } from "@tanstack/react-query"
import { EditorState } from "@tiptap/pm/state"
import { useCurrentEditor, type EditorEvents } from "@tiptap/react"
import dayjs from "dayjs"
import ky, { HTTPError } from "ky"
import { useSearchParams } from "react-router"
import { toast } from "sonner"

import { rejectAIEditsInJSON } from "@/lib/aiEditUtils"
import { DEFAULT_DOCUMENT_PATH } from "@/lib/constants"
import { TyceFile } from "@/lib/fileUtils"
import useTabs from "./use-tabs"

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
  const replaceCurrentTab = useTabStore((store) => store.replaceCurrentTab)
  const currentTab = useTabStore((store) => store.currentTab)
  const { openById } = useTabs()

  const [searchParams, setSearchParams] = useSearchParams()
  const documentId = searchParams.get("documentId") ?? ""

  const saveDocument = async (contentString: string) => {
    if (isSaving) return
    setIsSaving(true)
    const { currentTab } = useTabStore.getState() // ensure we get the most up to date state

    let force = true

    // lazy initialize document
    if (!currentTab?.documentId) {
      force = false
      const newDocumentName = "New Document." + TyceFile.Document
      sessionStorage.setItem("initialSave", "true")
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }

    try {
      const documentPath = currentTab?.documentPath ?? DEFAULT_DOCUMENT_PATH
      const fileName = documentPath.split("/").at(-1)!
      const file = new File([contentString], fileName, { type: "application/json" })

      console.log("uploading to knowledge base in saveDocument! ", currentTab?.documentId)

      const { document_id: newDocumentId, file_path: newDocumentPath } = await uploadToKnowledgeBase(
        file,
        S3Folder.DOCUMENTS,
        undefined,
        currentTab?.documentId || undefined,
      )
      if (currentTab) {
        replaceCurrentTab(newDocumentId, newDocumentPath)
        const params = new URLSearchParams(location.search)
        params.set("documentId", newDocumentId)
        setSearchParams(params, { replace: true })
      } else {
        openById(newDocumentId)
      }
      setLastSaved(0)
    } catch (error) {
      console.log(error)
      // Error handling is already done in the onError callback
    }
    setIsSaving(false)
  }

  async function loadDocument() {
    setDocumentStatus(undefined)
    const { currentTab } = useTabStore.getState() // ensure we get the most up to date state

    // Only clear editor if we're sure this is a new document (no documentId and no currentTab)
    if (!currentTab?.documentId) {
      // Only clear if we don't have a tab or the tab doesn't have a documentId
      if (!currentTab || !currentTab.documentId) {
        editor?.commands.setContent("", true)
        editor?.view.updateState(EditorState.create(editor.state))
      }
      return
    }

    let status: "opening" | "loading" = "opening"
    if (sessionStorage.getItem("initialSave")) {
      status = "loading"
      sessionStorage.removeItem("initialSave")
    }

    setDocumentStatus({
      status,
      message: `Opening document...`,
    })

    let documentContent = ""

    try {
      // Get presigned URL and fetch content directly from S3
      const { url } = await getDocumentDownloadUrl(currentTab?.documentId)
      const documentResponse = await ky(url)

      if (documentResponse.ok) {
        documentContent = await documentResponse.json()
      }
      setLastSaved(0)
    } catch (error) {
      console.error("Error loading document:", error)
      let message = "There was some issue while loading document"
      if (error instanceof HTTPError) {
        if (error.response.status === 404) {
          const fileName = currentTab?.documentPath?.split("/").at(-1)
          message = `Cannot find document ${fileName || currentTab?.documentId}`
        }
      }
      setDocumentStatus({ status: "error", message })
    } finally {
      // Always set content (either loaded or empty) and finish loading
      if (editor?.commands) {
        editor.commands.setContent(documentContent, true)
      }

      // Only update state if editor and its view are available
      if (editor?.view && editor.state) {
        editor.view.updateState(EditorState.create(editor.state))
      }

      setDocumentStatus({ status: "loaded" })
      await queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }
  }

  async function renameDocument(e: CustomEvent<{ tab: Tab; name: string }>) {
    if (!e.detail.tab.documentId) {
      // TODO: Implement when documentId does not exist yet
      console.error("documentId does not exist yet")
      return
    }

    try {
      const currentVirtualPath = e.detail.tab.documentPath
      const pathParts = currentVirtualPath.split("/")
      pathParts[pathParts.length - 1] = e.detail.name // Replace the last part (filename) with new name
      const newVirtualPath = pathParts.join("/")

      try {
        await renameDocumentService(e.detail.tab.documentId, newVirtualPath)
        replaceCurrentTab(e.detail.tab.documentId, newVirtualPath)
      } catch (error) {
        console.error("Error renaming document: ", error)
        toast.error("Failed to rename document")
        return
      }

      setLastSaved(0)
    } catch (error) {
      console.error("Error renaming document: ", error)
      toast.error("Failed to rename document")
      return
    }

    // No need to update search params since we're using document IDs
    queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
  }

  function onEditorCreate({ editor }: EditorEvents["create"]) {
    const params = new URLSearchParams(location.search)
    const tr = applyUniqueIds(editor.state.tr, editor.state.tr.doc)
    if (!params.has("documentId")) {
      // only prevent save for unsaved documents
      tr.setMeta("preventSave", true)
    }

    // Only dispatch if editor view is available
    if (editor.view) {
      editor.view.dispatch(tr)
      // calling update here manually because editor events are not bound yet
      onEditorUpdate({ transaction: tr, editor })
    }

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
  }

  function onEditorDestroy() {
    clearState()
  }

  async function initDocument() {
    if (!editor) {
      throw Error("Editor is not initialized")
    }
    await loadDocument()
    onEditorCreate({ editor })
    editor.on("create", onEditorCreate)
    editor.on("update", onEditorUpdate)
    editor.on("destroy", onEditorDestroy)
    document.addEventListener("onrenameend", renameDocument as unknown as EventListener)
  }

  useEffect(() => {
    if (!editor) {
      throw Error("Editor is not initialized")
    }

    if (currentTab?.documentId !== documentId) {
      console.log("documentId mismatch in useDocument()", currentTab, documentId)
      if (!currentTab?.documentPath.endsWith(`.${TyceFile.Document}`)) {
        console.error("documentPath in useDocument() DOESN'T END WITH .tc!!!")
      }
      // return
    }

    initDocument()
    const interval = setInterval(() => {
      setLastSaved((last) => last + 10)
    }, 10_000) // update every 10s
    return () => {
      if (editor) {
        editor.off("create", onEditorCreate)
        editor.off("update", onEditorUpdate)
        editor.off("destroy", onEditorDestroy)
      }
      document.removeEventListener("onrenameend", renameDocument as unknown as EventListener)
      clearInterval(interval)
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [currentTab?.documentId, currentTab?.id])

  return {
    documentId: currentTab?.documentId,
    documentStatus,
    isSaving,
    saveDocument,
    renameDocument,
    lastSaved: dayjs.duration(-lastSaved, "seconds").humanize(true),
  }
}
