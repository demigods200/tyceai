"use client"

import { use, useRef } from "react"
import { ImperativePanelGroupHandle } from "react-resizable-panels"

import Editor from "@/components/editor/Editor"
import ComposeMessage from "@/components/new/compose-message"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { cn } from "@/lib/utils"
import ChatMessages from "./chat-messages"
import DisplaySwitch from "./display-switch"

export default function Chat({
  searchParams,
}: {
  searchParams: Promise<{ mode: "editor" | "chat" | "both"; chatId: string; documentUrl: string }>
}) {
  const { mode = "both", chatId, documentUrl } = use(searchParams)
  const ref = useRef<ImperativePanelGroupHandle>(null)
  let editor = 65
  let chat = 35

  if (mode === "chat") {
    chat = 100
    editor = 0
  }
  if (mode === "editor") {
    editor = 100
    chat = 0
  }

  return (
    <div className="flex flex-col">
      <header className="border-b border-b-gray-200">
        <DisplaySwitch
          className="ml-auto p-3"
          mode={mode}
          onModeChange={(sizes: number[]) => {
            ref.current.setLayout(sizes)
          }}
        />
      </header>
      <ResizablePanelGroup
        direction="horizontal"
        className="[&>div]:transition-all [&>div]:h-[calc(100dvh_-_65px)]"
        ref={ref}>
        <ResizablePanel defaultSize={editor}>
          <Editor documentUrl={documentUrl} />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={chat}>
          <div
            className={cn(
              "container max-w-4xl mx-auto p-4 pt-0 flex flex-col h-full",
              mode === "both" && "border-l border-l-gray-200",
            )}>
            <ChatMessages chatId={chatId} />
            <ComposeMessage placeholder="Ask Anything, use + to add resources" />
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
