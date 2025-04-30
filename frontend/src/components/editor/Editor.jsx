"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
import { S3Folder, uploadToKnowledgeBase } from "@/services/s3Service"
import { useQueryClient } from "@tanstack/react-query"
import { useCurrentEditor } from "@tiptap/react"
import { generateSlug } from "random-word-slugs"

import { Spinner } from "@/components/ui/spinner"
import {
  applyEditOperation,
  getFlatContentOnPageLevel,
  getNodeIdsOnPageLevel,
  rejectAIEditsInJSON,
} from "@/lib/aiEditUtils"
import { TyceFile } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"
import AIEditNavigation from "./AIEditNavigation"
import TiptapEditor from "./TiptapEditor"

// import { DevTools } from "@/components/editor/DevTools"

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
  const setNodeIds = useEditorStore((state) => state.setNodeIds)
  const setEditor = useEditorStore((state) => state.setEditor)
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()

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
        queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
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
      params.set("documentUrl", newDocumentKey)
      router.replace(pathname + "?" + params.toString())
    }

    setIsSaving(true)
    try {
      const documentPath = documentUrl.split("/")
      const fileName = documentPath.pop().replace(".html", `.${TyceFile.Document}`)
      const file = new File([contentString], fileName, { type: "application/json" })

      await uploadToKnowledgeBase(file, documentPath.join("/"), null, true)
      setLastSaved(new Date())
    } catch (error) {
      console.log(error)
      // Error handling is already done in the onError callback
    } finally {
      setIsSaving(false)
    }
  }

  const onRename = async (editor, newName) => {
    const newDocumentName = newName + "." + TyceFile.Document
    const newDocumentKey = `${S3Folder.DOCUMENTS}/${newDocumentName}`
    let contentJSON
    if (!initialContent && !documentUrl) {
      contentJSON = getEmptyDocumentContent()
    } else {
      contentJSON = editor.getJSON()
    }

    if (documentUrl) {
      try {
        await apiClient.post("knowledge-base-document/rename", {
          old_key: documentUrl,
          new_key: newDocumentKey,
        })
        setLastSaved(new Date())
      } catch (error) {
        console.log("Error renaming document: ", error)
      }
    } else {
      // document doesn't exist, create it
      setIsSaving(true)
      const contentJSONWithoutEdits = rejectAIEditsInJSON(contentJSON)
      const contentString = JSON.stringify(contentJSONWithoutEdits)

      const file = new File([contentString], newDocumentName, { type: "application/json" })
      await uploadToKnowledgeBase(file, S3Folder.DOCUMENTS)
      setLastSaved(new Date())
      setIsSaving(false)
    }
    const params = new URLSearchParams(searchParams.toString())
    params.set("documentUrl", newDocumentKey)
    router.replace(pathname + "?" + params.toString())

    queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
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
        if (editor && !isDocumentLoading) {
          const content = editor.getJSON()
          setEditor(editor)
          setEditorJSONContent(content)
          setFlatContent(getFlatContentOnPageLevel(editor))
          setNodeIds(getNodeIdsOnPageLevel(editor))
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
    }, [editor, isDocumentLoading])

    useEffect(() => {
      const handleUpdate = ({ transaction }) => {
        if (!editor || isDocumentLoading || documentLoadError) return

        if (saveTimeoutRef.current) {
          clearTimeout(saveTimeoutRef.current)
        }

        setEditor(editor)
        const rawContent = editor.getJSON()
        setEditorJSONContent(rawContent)
        setFlatContent(getFlatContentOnPageLevel(editor))
        setNodeIds(getNodeIdsOnPageLevel(editor))

        if (transaction.getMeta("preventSave")) {
          return
        }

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
            console.error("Error processing content for saving:", error)
            toast.error("Failed to prepare document for saving.")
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
    }, [editor, isDocumentLoading, documentLoadError])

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

  const menuActions = <div className="flex items-center"></div>

  const fileName = documentUrl?.split("/").pop().split(".")[0] ?? "New Document"

  return (
    <div className="flex flex-col h-full relative">
      <TiptapEditor content={initialContent} fileName={fileName} onRename={onRename} menuActions={menuActions}>
        <AutoSave />
        {/* <EditOperationsProcessor /> */}
        {/* <DevTools /> */}
      </TiptapEditor>
      <AIEditNavigation />
    </div>
  )
}
