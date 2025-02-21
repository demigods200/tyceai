"use client"

import { useEffect, useRef, useState } from "react"
import { S3Folder, uploadFileToS3 } from "@/services/s3Service"
import { useCurrentEditor } from "@tiptap/react"

import { Spinner } from "@/components/ui/spinner"
import ActionBar from "./action-bar"
import TiptapEditor from "./TiptapEditor"
import WorkflowSidebar from "./WorkflowSidebar"

export default function Editor({ documentUrl, isChatOpen }) {
  const saveTimeoutRef = useRef(null)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [isDocumentLoading, setIsDocumentLoading] = useState(true)
  const [initialContent, setInitialContent] = useState(null)
  const [documentLoadError, setDocumentLoadError] = useState(null)
  const [isWorkflowOpen, setIsWorkflowOpen] = useState(false)

  useEffect(() => {
    async function loadDocument() {
      if (!documentUrl) {
        setIsDocumentLoading(false)
        setDocumentLoadError("No document ID provided")
        return
      }

      setIsDocumentLoading(true)
      setDocumentLoadError(null)

      try {
        const s3Key = documentUrl
        const documentUrlResponse = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/s3/get-download-url?key=${encodeURIComponent(s3Key)}`,
        )
        if (!documentUrlResponse.ok) {
          throw new Error("Failed to get document URL")
        }
        const { url } = await documentUrlResponse.json()
        const documentResponse = await fetch(url)
        if (!documentResponse.ok) {
          throw new Error("Failed to load document")
        }
        const documentContent = await documentResponse.text()
        setInitialContent(documentContent)
      } catch (error) {
        console.error("Error loading document:", error)
        setDocumentLoadError("Error loading document. Please try again later.")
      } finally {
        setIsDocumentLoading(false)
      }
    }

    loadDocument()
  }, [documentUrl])

  const saveDocument = async (content) => {
    if (!documentUrl || isSaving) return

    setIsSaving(true)
    try {
      const documentPath = documentUrl.split("/")
      const fileName = documentPath.pop().replace(".html", ".json")
      const file = new File([content], fileName, { type: "application/json" })

      await uploadFileToS3(file, documentPath.join("/"))
      setLastSaved(new Date())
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
    editor.on("update", () => {
      // Don't save if we're still loading or have an error
      if (isDocumentLoading || documentLoadError || !documentUrl) return

      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
      saveTimeoutRef.current = setTimeout(() => {
        saveDocument(JSON.stringify(editor.getJSON()))
      }, 2000)
    })

    return null
  }

  const menuActions = (
    <div className="flex items-center">
      <ActionBar
        showWorkflowButton={!isChatOpen}
        isWorkflowOpen={isWorkflowOpen}
        onWorkflowToggle={() => setIsWorkflowOpen(!isWorkflowOpen)}
      />
      <WorkflowSidebar isOpen={isWorkflowOpen} onClose={() => setIsWorkflowOpen(false)} />
    </div>
  )
  let fileName = documentUrl?.split("/").pop()
  fileName = fileName === "Contract.json" ? "Contract Template" : fileName
  fileName = fileName === "Citibank SOW.json" ? "Citibank SOW" : fileName

  return (
    <div className="flex flex-col container mx-auto h-full">
      {initialContent !== null && (
        <TiptapEditor content={initialContent} fileName={fileName} menuActions={menuActions}>
          <AutoSave />
        </TiptapEditor>
      )}
    </div>
  )
}
