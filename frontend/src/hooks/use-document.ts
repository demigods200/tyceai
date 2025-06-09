import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
import { S3Folder, uploadToKnowledgeBase } from "@/services/s3Service"
import { useQueryClient } from "@tanstack/react-query"
import { EditorEvents, useCurrentEditor } from "@tiptap/react"
import dayjs from "dayjs"
import { generateSlug } from "random-word-slugs"
import { toast } from "sonner"

import { rejectAIEditsInJSON } from "@/lib/aiEditUtils"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"

export default function useDocument(documentUrl: string) {
  const { editor } = useCurrentEditor()
  const timeoutRef = useRef(null)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<number>() // seconds ago
  const queryClient = useQueryClient()

  const [documentStatus, setDocumentStatus] = useState<{ status: "opening" | "loading" | "error"; message: string }>()

  const setEditorJSONContent = useEditorStore((state) => state.setJSONContent)
  const setEditor = useEditorStore((state) => state.setEditor)

  const router = useRouter()
  const pathname = usePathname()
  const [currentUrl, setCurrentUrl] = useState("")

  const saveDocument = async (contentString: string) => {
    if (isSaving) return
    setIsSaving(true)

    // lazy initialize document
    if (!documentUrl) {
      const slug = generateSlug(1, {
        format: "title",
        partsOfSpeech: ["adjective"], // "noun"],
        categories: {
          adjective: ["appearance", "color", "condition", "personality", "size"],
          // noun: ["animals", "business", "food", "place", "technology", "thing"],
        },
      })
      // const newDocumentName = `New ${slug} Document.${TyceFile.Document}`
      const newDocumentName = "New Document." + TyceFile.Document
      const newDocumentKey = `${S3Folder.DOCUMENTS}/${newDocumentName}`
      const params = new URLSearchParams(location.search)
      documentUrl = newDocumentKey
      params.set("documentUrl", documentUrl)
      router.replace(pathname + "?" + params.toString())
    }
    try {
      const documentPath = documentUrl.split("/")
      const fileName = documentPath.pop()
      const file = new File([contentString], fileName, { type: "application/json" })

      await uploadToKnowledgeBase(file, documentPath.join("/"), null, true)
      setLastSaved(0)
    } catch (error) {
      console.log(error)
      // Error handling is already done in the onError callback
    }
    setIsSaving(false)
  }

  async function loadDocument() {
    if (!documentUrl) {
      editor.commands.setContent("")
      return
    }

    let status: "opening" | "loading" = "opening"
    if (currentUrl && documentUrl === currentUrl) {
      status = "loading"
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
      const documentResponse = await fetch(url)
      // Only use the loaded content if the fetch was successful
      if (documentResponse.ok) {
        documentContent = await documentResponse.json()
      }
      setLastSaved(0)
      setDocumentStatus(undefined)
    } catch (error) {
      console.error("Error loading document:", error)
      setDocumentStatus({ status: "error", message: error })
      // We'll use the default empty document
    } finally {
      // Always set content (either loaded or empty) and finish loading
      editor.commands.setContent(documentContent)
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }
  }

  async function renameDocument(newName: string) {
    const newDocumentName = newName + "." + TyceFile.Document
    const newDocumentKey = `${S3Folder.DOCUMENTS}/${newDocumentName}`
    let contentJSON: Record<string, unknown>
    if (!documentUrl) {
      contentJSON = {}
    } else {
      contentJSON = editor.getJSON()
    }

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
        console.log("Error renaming document: ", error)
      }
    } else {
      // document doesn't exist, create it
      setIsSaving(true)
      const contentJSONWithoutEdits = rejectAIEditsInJSON(editor)
      const contentString = JSON.stringify(contentJSONWithoutEdits)

      const file = new File([contentString], newDocumentName, { type: "application/json" })
      await uploadToKnowledgeBase(file, S3Folder.DOCUMENTS)
      setLastSaved(0)
      setIsSaving(false)
    }
    const params = new URLSearchParams(location.search)
    params.set("documentUrl", newDocumentKey)
    router.replace(pathname + "?" + params.toString())

    queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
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

  async function initDocument() {
    await loadDocument()
    onEditorCreate({ editor })
    editor.on("create", onEditorCreate)
    editor.on("update", onEditorUpdate)
  }

  useEffect(() => {
    initDocument()
    const interval = setInterval(() => {
      setLastSaved((last) => last + 10)
    }, 10_000) // update every 10s
    if (documentUrl !== currentUrl) {
      setCurrentUrl(documentUrl)
    }
    return () => {
      editor.off("create", onEditorCreate)
      editor.off("update", onEditorUpdate)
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
    renameDocument,
    lastSaved: dayjs.duration(-lastSaved, "seconds").humanize(true),
  }
}
