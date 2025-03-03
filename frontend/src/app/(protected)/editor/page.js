"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"

import ChatSidebar from "@/components/chat/ChatSidebar"
import Editor from "@/components/editor/Editor"
import { createNewDocument } from "@/components/editor/utils"
import { withSuspense } from "@/components/shared/withSuspense"

function EditorContent() {
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")
  const chatParam = searchParams.get("chat")

  const [isChatOpen, setIsChatOpen] = useState(() => {
    return chatParam !== null ? chatParam === "true" : true
  })

  const [splitPosition, setSplitPosition] = useState(50)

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
        <Editor documentUrl={documentUrl} isChatOpen={isChatOpen} />
      </div>
    </div>
  )
}

export default withSuspense(EditorContent)
