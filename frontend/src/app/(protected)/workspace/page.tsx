"use client"

import { use, useCallback, useEffect, useRef, useState } from "react"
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

  const editorMin = mode === "both" ? 50 : 0
  const editorMax = mode === "both" ? 70 : 100
  const chatMin = mode === "both" ? 30 : 0
  const chatMax = mode === "both" ? 50 : 100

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
        <ResizablePanel defaultSize={split[0]} minSize={editorMin} maxSize={editorMax}>
          <Editor key={documentUrl} documentUrl={documentUrl} />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={split[1]} className="border-l border-l-gray-200" minSize={chatMin} maxSize={chatMax}>
          <div className="container max-w-4xl mx-auto p-4 pt-0 flex flex-col h-full">
            <ChatMessages chatId={chatId} />
            <ComposeMessage placeholder="Ask Anything, use + to add resources" />
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
