"use client"

import { use, useCallback, useEffect, useRef, useState } from "react"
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

  const setupSplits = useCallback(() => {
    if (mode === "chat") {
      return [0, 100]
    }
    if (mode === "editor") {
      return [100, 0]
    }
    return [65, 35]
  }, [mode])

  const [split, setSplit] = useState(setupSplits)

  useEffect(() => {
    setSplit(setupSplits)
    ref.current.setLayout(setupSplits())
  }, [mode, setupSplits])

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
        <ResizablePanel defaultSize={split[0]}>
          <Editor key={documentUrl} documentUrl={documentUrl} />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={split[1]} className="border-l border-l-gray-200">
          <div className="container max-w-4xl mx-auto p-4 pt-0 flex flex-col h-full">
            <ChatMessages chatId={chatId} />
            <ComposeMessage placeholder="Ask Anything, use + to add resources" />
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
