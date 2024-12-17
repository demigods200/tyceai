"use client"

import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"

import ChatSidebar from "@/components/chat/ChatSidebar"
import RichTextEditor from "@/components/editor/RichTextEditor"

function EditorContent() {
  const searchParams = useSearchParams()
  const documentId = searchParams.get("documentId")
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
        <RichTextEditor documentId={documentId} />
      </div>
    </div>
  )
}

export default function EditorPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <EditorContent />
    </Suspense>
  )
}
