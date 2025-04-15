"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
import { S3Folder, uploadToKnowledgeBase } from "@/services/s3Service"
import { useCurrentEditor } from "@tiptap/react"
import { generateSlug } from "random-word-slugs"

import { Spinner } from "@/components/ui/spinner"
import { applyEditOperation, getFlatContentOnPageLevel, rejectAIEditsInJSON } from "@/lib/aiEditUtils"
import { TyceFile } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"
import ActionBar from "./action-bar"
import { DevTools } from "./DevTools"
import TiptapEditor from "./TiptapEditor"
import WorkflowSidebar from "./WorkflowSidebar"

function getEmptyDocumentContent() {
  return {
    type: "doc",
    content: [
      {
        type: "page",
        attrs: {
          marginTop: 96,
          marginBottom: 96,
          marginLeft: 96,
          marginRight: 96,
        },
        content: [
          {
            type: "paragraph",
            attrs: {},
            content: [],
          },
        ],
      },
    ],
  }
}

export default function Editor({ documentUrl }) {
  const saveTimeoutRef = useRef(null)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [isDocumentLoading, setIsDocumentLoading] = useState(true)
  const [initialContent, setInitialContent] = useState()
  const [documentLoadError, setDocumentLoadError] = useState(null)
  const setFilepath = useEditorStore((state) => state.setFilepath)
  const setEditorJSONContent = useEditorStore((state) => state.setJSONContent)
  const setFlatContent = useEditorStore((state) => state.setFlatContent)
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    async function loadDocument() {
      if (!documentUrl) {
        setIsDocumentLoading(false)
        return
      }

      setIsDocumentLoading(true)
      setDocumentLoadError(null)

      // Default to empty document - will be used in all error cases
      let documentContent = JSON.stringify(getEmptyDocumentContent())

      try {
        // Try to load existing document
        const s3Key = documentUrl
        const documentUrlResponse = await apiClient.get("s3/get-download-url", { params: { key: s3Key } })

        // Only proceed if we got a successful response
        if (documentUrlResponse.status === 200) {
          const { url } = documentUrlResponse.data
          const documentResponse = await fetch(url)
          // Only use the loaded content if the fetch was successful
          if (documentResponse.ok) {
            documentContent = await documentResponse.text()
          }
        }
      } catch (error) {
        console.error("Error loading document:", error)
        // We'll use the default empty document
      } finally {
        // Always set content (either loaded or empty) and finish loading
        setInitialContent(documentContent)
        setIsDocumentLoading(false)
      }
    }

    loadDocument()
  }, [documentUrl])

  // Update filename when URL changes
  useEffect(() => {
    if (documentUrl) {
      setFilepath(documentUrl)
    }
  }, [documentUrl, setFilepath])

  // Clear global editor content state when component unmounts
  useEffect(() => {
    return () => {
      useEditorStore.getState().clearState()
    }
  }, [])

  const saveDocument = async (contentString) => {
    if (isSaving) return

    if (!documentUrl) {
      // lazy initialize document
      const slug = generateSlug(1, {
        format: "Title",
        partsOfSpeech: ["adjective"], // "noun"],
        categories: {
          adjective: ["appearance", "color", "condition", "personality", "size"],
          // noun: ["animals", "business", "food", "place", "technology", "thing"],
        },
      })
      // const newDocumentName = `New ${slug} Document.${TyceFile.Document}`
      const newDocumentName = "New Document." + TyceFile.Document
      const newDocumentKey = `${S3Folder.DOCUMENTS}/${newDocumentName}`
      documentUrl = newDocumentKey
      const params = new URLSearchParams(searchParams.toString())
      params.set("documentUrl", documentUrl)
      router.replace(pathname + "?" + params.toString())
    }

    setIsSaving(true)
    try {
      const documentPath = documentUrl.split("/")
      const fileName = documentPath.pop().replace(".html", `.${TyceFile.Document}`)
      const file = new File([contentString], fileName, { type: "application/json" })

      await uploadToKnowledgeBase(file, documentPath.join("/"))
      setLastSaved(new Date())
      console.log("Document saved successfully!")
    } catch (error) {
      console.log(error)
      // Error handling is already done in the onError callback
    } finally {
      setIsSaving(false)
    }
  }

  if (isDocumentLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Spinner size={50} />
      </div>
    )
  }

  if (documentLoadError) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-red-500">{documentLoadError}</div>
      </div>
    )
  }

  function AutoSave() {
    const { editor } = useCurrentEditor()

    useEffect(() => {
      const processInitialContent = () => {
        if (editor) {
          const content = editor.getJSON()
          setEditorJSONContent(content)
          setFlatContent(getFlatContentOnPageLevel(editor))
        }
      }

      if (editor) {
        editor.on("create", processInitialContent)
        // Also run on mount in case 'create' event fires before useEffect runs
        processInitialContent()
      }

      return () => {
        if (editor) {
          editor.off("create", processInitialContent)
        }
      }
    }, [editor])

    useEffect(() => {
      const handleUpdate = () => {
        if (!editor || isDocumentLoading || documentLoadError) return

        if (saveTimeoutRef.current) {
          clearTimeout(saveTimeoutRef.current)
        }

        const rawContent = editor.getJSON()
        setEditorJSONContent(rawContent)
        setFlatContent(getFlatContentOnPageLevel(editor))

        saveTimeoutRef.current = setTimeout(() => {
          try {
            const contentJSONWithoutEdits = rejectAIEditsInJSON(rawContent)
            if (contentJSONWithoutEdits) {
              const contentString = JSON.stringify(contentJSONWithoutEdits)
              saveDocument(contentString)
            } else {
              console.warn(
                `Content without edits resulted in ${contentJSONWithoutEdits}, skipping knowledge base save.`,
              )
            }
          } catch (error) {
            console.error("Error resolving AI edits in JSON:", error)
          }
        }, 2000)
      }

      if (editor) {
        editor.on("update", handleUpdate)
      }

      return () => {
        if (editor) {
          editor.off("update", handleUpdate)
        }
        if (saveTimeoutRef.current) {
          clearTimeout(saveTimeoutRef.current)
        }
      }
    }, [editor, isDocumentLoading, documentLoadError, documentUrl])

    return null
  }

  function EditOperationsProcessor() {
    const { editor } = useCurrentEditor()
    const editOperations = useEditorStore((state) => state.editOperations)
    const clearEditOperations = useEditorStore((state) => state.clearEditOperations)

    useEffect(() => {
      if (!editor || !editOperations.length) return

      // Process all pending edit operations
      editOperations.forEach((operation) => {
        applyEditOperation(editor, operation)
      })

      // Clear the operations after processing
      clearEditOperations()
    }, [editor, editOperations, clearEditOperations])

    return null
  }

  const menuActions = (
    <div className="flex items-center">
      {/* <ActionBar
        showWorkflowButton={!isChatOpen}
        isWorkflowOpen={isWorkflowOpen}
        onWorkflowToggle={() => setIsWorkflowOpen(!isWorkflowOpen)}
      />
      <WorkflowSidebar isOpen={isWorkflowOpen} onClose={() => setIsWorkflowOpen(false)} /> */}
    </div>
  )
  const fileName = documentUrl?.split("/").pop() ?? null

  return (
    <div className="flex flex-col h-full">
      <TiptapEditor content={initialContent} fileName={fileName} menuActions={menuActions}>
        <AutoSave />
        <EditOperationsProcessor />
        {/* <DevTools /> */}
      </TiptapEditor>
    </div>
  )
}
