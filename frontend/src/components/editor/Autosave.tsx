import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
import { S3Folder, uploadToKnowledgeBase } from "@/services/allServices"
import { TooltipPortal } from "@radix-ui/react-tooltip"
import { IconCloudCheck, IconLoader2, IconRefresh, IconX } from "@tabler/icons-react"
import { useQueryClient } from "@tanstack/react-query"
import { EditorEvents, useCurrentEditor } from "@tiptap/react"
import { generateSlug } from "random-word-slugs"
import { toast } from "sonner"

import { rejectAIEditsInJSON } from "@/lib/aiEditUtils"
import dayjs from "@/lib/dayjs"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

export default function AutoSave() {
  const { editor } = useCurrentEditor()
  const timeoutRef = useRef(null)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date>()
  const queryClient = useQueryClient()

  const [documentStatus, setDocumentStatus] = useState<{ status: "loading" | "error"; message: string }>()

  const setEditorJSONContent = useEditorStore((state) => state.setJSONContent)
  const setEditor = useEditorStore((state) => state.setEditor)

  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  let documentUrl = searchParams.get("documentUrl")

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
      setLastSaved(new Date())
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

    setDocumentStatus({ status: "loading", message: `Opening ${documentUrl.split("/").at(-1)}` })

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
    return () => {
      editor.off("create", onEditorCreate)
      editor.off("update", onEditorUpdate)
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  if (documentStatus && !editor.state.doc.textContent) {
    return (
      <div
        className="flex items-center justify-center outline-0 absolute inset-0 h-full bg-black/30 z-50"
        aria-describedby="">
        <div className="absolute inset-0" />
        <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
          {documentStatus.status === "loading" && <IconLoader2 className="animate-spin" />}
          {documentStatus.status === "error" && <IconX className="animate-spin" />}
          {documentStatus.message}
        </p>
      </div>
    )
  }

  if (isSaving) {
    return <IconRefresh className="animate-spin size-5 direction-reverse" />
  }

  if (documentUrl) {
    return (
      <Tooltip>
        <TooltipTrigger>
          <IconCloudCheck className="size-5" />
        </TooltipTrigger>
        <TooltipPortal>
          <TooltipContent side="right">Last saved {dayjs().to(lastSaved)}</TooltipContent>
        </TooltipPortal>
      </Tooltip>
    )
  }

  return null
}
