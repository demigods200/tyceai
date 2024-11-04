"use client"

import ChatSection from "@/components/chat/ChatSection"

export default function ChatPage() {
  return (
    <div className="h-[calc(100vh-4rem)] w-full max-w-3xl mx-auto p-4">
      <ChatSection showQuickActions={true} />
    </div>
  )
}
