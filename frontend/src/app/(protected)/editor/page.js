"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { S3Folder } from "@/services/s3Service"
import { generateSlug } from "random-word-slugs"

import ChatSidebar from "@/components/chat/ChatSidebar"
import Editor from "@/components/editor/Editor"
import { withSuspense } from "@/components/shared/withSuspense"

function EditorContent() {
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")
  const chatParam = searchParams.get("chat")

  const [isChatOpen, setIsChatOpen] = useState(() => {
    return chatParam !== null ? chatParam === "true" : true
  })

  const [splitPosition, setSplitPosition] = useState(50)

  // Create a stable function reference with useCallback
  const createNewDocument = useCallback(() => {
    const slug = generateSlug(2, {
      format: "Title",
      partsOfSpeech: ["adjective", "noun"],
      categories: {
        adjective: ["appearance", "color", "condition", "personality", "size"],
        noun: ["animals", "business", "food", "place", "technology", "thing"],
      },
    })

    const newDocumentName = `Untitled ${slug}.json`
    const newDocumentUrl = `${S3Folder.DOCUMENTS}/${newDocumentName}`

    const params = new URLSearchParams(window.location.search)
    params.set("documentUrl", newDocumentUrl)
    // Use window.location instead of router.replace() to ensure a clean navigation
    window.location.href = `/editor?${params.toString()}`
    return false
  }, [])

  useEffect(() => {
    if (!documentUrl) {
      // Redirect to a new document if no documentUrl is provided
      createNewDocument()
    }
  }, [documentUrl, createNewDocument])

  return (
    <div id="split-container" className="flex h-full ">
      <ChatSidebar
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        onOpen={() => setIsChatOpen(true)}
        splitPosition={splitPosition}
        onSplitPositionChange={setSplitPosition}
      />

      <div
        style={{ width: isChatOpen ? `${100 - splitPosition}%` : "100%" }}
        className="h-full bg-neutral-100 dark:bg-gray-900 flex flex-col px-10 pt-10">
        <Editor documentUrl={documentUrl} isChatOpen={isChatOpen} createNewDocument={createNewDocument} />
      </div>
    </div>
  )
}

export default withSuspense(EditorContent)
