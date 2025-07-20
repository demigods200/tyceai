import { useEffect, useRef, useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import { S3Folder, uploadToKnowledgeBase } from "@/services/allServices"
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
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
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
  const replaceTab = useTabStore((store) => store.replaceTab)
  const tabs = useTabStore((store) => store.tabs)
  const { openTab } = useTabs()

  const [searchParams, setSearchParams] = useSearchParams()
  let documentUrl = searchParams.get("documentUrl") ?? ""

  const saveDocument = async (contentString: string) => {
    if (isSaving) return
    setIsSaving(true)
    const { currentTab } = useTabStore.getState()

    let force = true

    // lazy initialize document
    if (!documentUrl) {
      force = false
      const newDocumentName = "New Document." + TyceFile.Document
      const newDocumentKey = `${S3Folder.DOCUMENTS}/${newDocumentName}`
      sessionStorage.setItem("initialSave", "true")
      documentUrl = newDocumentKey
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }

    try {
      const documentPath = documentUrl.split("/")
      const fileName = documentPath.pop()!
      const file = new File([contentString], fileName, { type: "application/json" })

      const { file_path } = await uploadToKnowledgeBase(file, documentPath.join("/"), undefined, force)
      if (currentTab) {
        replaceTab(file_path)
        const params = new URLSearchParams(location.search)
        params.set("documentUrl", file_path)
        setSearchParams(params, { replace: true })
      } else {
        openTab(file_path)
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
    if (!documentUrl) {
      editor?.commands.setContent("", true)
      editor?.view.updateState(EditorState.create(editor.state))
      return
    }

    let status: "opening" | "loading" = "opening"
    if (sessionStorage.getItem("initialSave")) {
      status = "loading"
      sessionStorage.removeItem("initialSave")
    }

    if (tabs.length === 0) {
      openTab(documentUrl, false)
    }

    setDocumentStatus({
      status,
      message: `Opening ${documentUrl.split("/").at(-1)}`,
    })
    // Default to empty document - will be used in all error cases
    let documentContent = ""

    try {
      // Try to load existing document
      const documentUrlResponse = await apiClient
        .get("s3/get-download-url", { searchParams: { key: documentUrl } })
        .json<{ url: string }>()

      // Only proceed if we got a successful response
      const { url } = documentUrlResponse
      const documentResponse = await ky(url)
      // Only use the loaded content if the fetch was successful
      if (documentResponse.ok) {
        documentContent = await documentResponse.json()
      }
      setLastSaved(0)
    } catch (error) {
      console.error("Error loading document:", error)
      let message = "There was some issue while loading document"
      if (error instanceof HTTPError) {
        if (error.response.status === 404) {
          message = `Cannot find ${documentUrl.split("/").at(-1)} in your files`
        }
      }
      setDocumentStatus({ status: "error", message })
    } finally {
      // Always set content (either loaded or empty) and finish loading
      editor?.commands.setContent(documentContent, true)
      // Reset state to erase old document history
      editor?.view.updateState(EditorState.create(editor.state))

      setDocumentStatus({ status: "loaded" })
      await queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }
  }

  async function renameDocument(e: CustomEvent<{ tab: Tab; name: string }>) {
    let newDocumentKey = `${S3Folder.DOCUMENTS}/${e.detail.name}`
    if (documentUrl) {
      const pathParts = documentUrl.split("/")
      pathParts.splice(-1, 1, e.detail.name)
      newDocumentKey = pathParts.join("/")
    }
    const newDocumentName = newDocumentKey.split("/").at(-1)!

    if (newDocumentKey === documentUrl) {
      return
    }

    // instantly update tab name
    replaceTab(newDocumentKey)

    if (documentUrl) {
      try {
        await apiClient.post("knowledge-base-document/rename", {
          json: {
            old_key: documentUrl,
            new_key: newDocumentKey,
          },
        })
        setLastSaved(0)
      } catch (error) {
        // revert if rename fails
        replaceTab(documentUrl)
        console.error("Error renaming document: ", error)
        return
      }
    } else {
      // document doesn't exist, create it
      setIsSaving(true)
      const contentJSONWithoutEdits = rejectAIEditsInJSON(editor!)
      const contentString = JSON.stringify(contentJSONWithoutEdits)

      const file = new File([contentString], newDocumentName, { type: "application/json" })
      await uploadToKnowledgeBase(file, S3Folder.DOCUMENTS)
      setLastSaved(0)
      setIsSaving(false)
    }

    const params = new URLSearchParams(location.search)
    params.set("documentUrl", newDocumentKey)
    setSearchParams(params, { replace: true })
    queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
  }

  function onEditorCreate({ editor }: EditorEvents["create"]) {
    const params = new URLSearchParams(location.search)
    const tr = applyUniqueIds(editor.state.tr, editor.state.tr.doc)
    if (!params.has("documentUrl")) {
      // only prevent save for unsaved documents
      tr.setMeta("preventSave", true)
    }
    editor.view.dispatch(tr)
    // calling update here manually because editor events are not bound yet
    onEditorUpdate({ transaction: tr, editor })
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

    initDocument()
    const interval = setInterval(() => {
      setLastSaved((last) => last + 10)
    }, 10_000) // update every 10s
    return () => {
      editor.off("create", onEditorCreate)
      editor.off("update", onEditorUpdate)
      editor.off("destroy", onEditorDestroy)
      document.removeEventListener("onrenameend", renameDocument as unknown as EventListener)
      clearInterval(interval)
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [documentUrl])

  return {
    documentUrl,
    documentStatus,
    isSaving,
    saveDocument,
    renameDocument,
    lastSaved: dayjs.duration(-lastSaved, "seconds").humanize(true),
  }
}
