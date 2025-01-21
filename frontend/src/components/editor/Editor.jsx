"use client"

import { useEffect, useRef, useState } from "react"
import { uploadFilesToS3 } from "@/services/uploadService"

import { Spinner } from "@/components/ui/spinner"
import TiptapEditor, { useEditorContext } from "./TiptapEditor"

export default function Editor({ documentUrl }) {
  const saveTimeoutRef = useRef(null)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [isDocumentLoading, setIsDocumentLoading] = useState(true)
  const [initialContent, setInitialContent] = useState(null)
  const [documentLoadError, setDocumentLoadError] = useState(null)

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
        // TODO: remove this setTimeout and put loading=false in `finally` block, it's for demo purposes
        setTimeout(() => {
          setInitialContent(documentContent)
          setIsDocumentLoading(false)
        }, 3000)
      } catch (error) {
        console.error("Error loading document:", error)
        setDocumentLoadError("Error loading document. Please try again later.")
        setIsDocumentLoading(false)
      }
    }

    loadDocument()
  }, [documentUrl])

  const saveDocument = async (content) => {
    if (!documentUrl || isSaving) return

    setIsSaving(true)
    try {
      const fileName = documentUrl.replace(".html", ".json")
      const file = new File([content], fileName, { type: "application/json" })

      await uploadFilesToS3(
        [file],
        null,
        () => {
          setLastSaved(new Date())
        },
        null,
      )
    } catch (error) {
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
    const editor = useEditorContext()
    editor?.on("update", () => {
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

  return (
    <div className="flex flex-col container mx-auto h-full">
      {/* Document Header */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-semibold">
              {documentUrl
                ?.split("/")
                .pop()
                .replace(/\.[^/.]+$/, "")}
            </h2>
            <span className="px-2 py-1 text-sm bg-gray-200 dark:bg-gray-800 rounded">DRAFT</span>
          </div>
          <div className="text-sm text-gray-500">
            {isSaving
              ? "Saving..."
              : lastSaved
                ? `Last saved ${new Date(lastSaved).toLocaleTimeString()}`
                : "Not Saved Yet"}
          </div>
        </div>
      </div>
      {initialContent !== null && (
        <TiptapEditor content={initialContent}>
          <AutoSave />
        </TiptapEditor>
      )}
    </div>
  )
}
