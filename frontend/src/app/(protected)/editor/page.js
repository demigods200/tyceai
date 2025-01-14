"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"

import ChatSidebar from "@/components/chat/ChatSidebar"
import RichTextEditor from "@/components/editor/RichTextEditor"
import { withSuspense } from "@/components/shared/withSuspense"

function EditorContent() {
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")
  const chatParam = searchParams.get("chat")

  const [isChatOpen, setIsChatOpen] = useState(() => {
    return chatParam !== null ? chatParam === "true" : true
  })

  const [splitPosition, setSplitPosition] = useState(40)

  return (
    <div id="split-container" className="flex h-full w-full">
      <ChatSidebar
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        onOpen={() => setIsChatOpen(true)}
        splitPosition={splitPosition}
        onSplitPositionChange={setSplitPosition}
      />

      <div
        style={{ width: isChatOpen ? `${100 - splitPosition}%` : "100%" }}
        className="h-full bg-gray-100 dark:bg-gray-900 flex flex-col">
        <RichTextEditor documentUrl={documentUrl} />
      </div>
    </div>
  )
}

export default withSuspense(EditorContent)
