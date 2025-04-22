"use client"

import { use, useCallback, useEffect, useRef, useState } from "react"
import { useChat } from "@/hooks/use-chat"
import { ImperativePanelGroupHandle } from "react-resizable-panels"

import Editor from "@/components/editor/Editor"
import ComposeMessage from "@/components/new/compose-message"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import ChatMessages from "./chat-messages"
import DisplaySwitch from "./display-switch"

export default function Chat({
  searchParams,
}: {
  searchParams: Promise<{ mode: "editor" | "chat" | "both"; chatId: string; documentUrl: string }>
}) {
  const { mode = "both", chatId, documentUrl } = use(searchParams)
  const ref = useRef<ImperativePanelGroupHandle>(null)
  const { sendMessage, isLoading } = useChat()

  const getSplits = useCallback((newMode: typeof mode) => {
    let splits = [65, 35]
    if (newMode === "chat") {
      splits = [0, 100]
    }
    if (newMode === "editor") {
      splits = [100, 0]
    }
    return splits
  }, [])

  const split = getSplits(mode)

  useEffect(() => {
    const splits = getSplits(mode)
    ref.current.setLayout(splits)
  }, [mode, getSplits])

  return (
    <div className="flex flex-col">
      <header className="border-b border-b-gray-200">
        <DisplaySwitch
          className="ml-auto p-3"
          mode={mode}
          setupSplits={(newMode) => {
            const splits = getSplits(newMode)
            ref.current.setLayout(splits)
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
          <div className="pt-0 flex flex-col h-full">
            <ChatMessages chatId={chatId} isStreaming={isLoading} />
            <div className="container max-w-4xl mx-auto p-4 pt-0">
              <ComposeMessage
                placeholder="Ask Anything, use + to add resources"
                sendMessage={sendMessage}
                isLoading={isLoading}
              />
            </div>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
