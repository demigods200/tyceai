"use client"

import { use, useCallback, useEffect, useRef } from "react"
import { useChat } from "@/hooks/use-chat"
import clsx from "clsx"
import { ImperativePanelGroupHandle } from "react-resizable-panels"

import ComposeMessage from "@/components/chat/compose-message"
import Editor from "@/components/editor/Editor"
import EditorTabs from "@/components/editor/EditorTabs"
import { useOnboardingTour } from "@/components/new/onboarding-tour"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import ChatMessages from "./chat-messages"
import DisplaySwitch from "./display-switch"

const MIN_EDITOR_SIZE = 50
const MAX_EDITOR_SIZE = 70

export default function Workspace({
  searchParams,
}: {
  searchParams: Promise<{ mode: "editor" | "chat" | "both"; chatId: string; documentUrl: string }>
}) {
  const { mode = "both", chatId } = use(searchParams)
  const ref = useRef<ImperativePanelGroupHandle>(null)
  const { sendMessage, isLoading, stopGeneration } = useChat()

  useOnboardingTour()

  const getDefaultSizes = useCallback((newMode: typeof mode) => {
    let sizes = [65, 35]
    if (newMode === "chat") {
      sizes = [0, 100]
    }
    if (newMode === "editor") {
      sizes = [100, 0]
    }
    return sizes
  }, [])

  const sizes = getDefaultSizes(mode)

  useEffect(() => {
    const sizes = getDefaultSizes(mode)
    ref.current.setLayout(sizes)
  }, [mode, getDefaultSizes])

  return (
    <div className="flex flex-col">
      <header className="@container flex justify-between h-10">
        {["both", "editor"].includes(mode) && <EditorTabs />}
        <div className={clsx(mode === "chat" && "border-b border-b-gray-200 flex-1 flex justify-end")}>
          <DisplaySwitch
            className="ml-auto"
            mode={mode}
            setupSizes={(newMode) => {
              const sizes = getDefaultSizes(newMode)
              ref.current.setLayout(sizes)
            }}
          />
        </div>
      </header>
      <ResizablePanelGroup
        direction="horizontal"
        className="[&>div]:transition-all [&>div]:h-[calc(100dvh_-_40px)]"
        ref={ref}>
        <ResizablePanel
          defaultSize={sizes[0]}
          minSize={mode === "both" ? MIN_EDITOR_SIZE : 0}
          maxSize={mode === "both" ? MAX_EDITOR_SIZE : 100}>
          <Editor />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel
          defaultSize={sizes[1]}
          className="border-l border-l-gray-200"
          minSize={mode === "both" ? 100 - MAX_EDITOR_SIZE : 0}
          maxSize={mode === "both" ? 100 - MIN_EDITOR_SIZE : 100}>
          <div id="chat-container" className="pt-0 flex flex-col h-full">
            <ChatMessages chatId={chatId} isStreaming={isLoading} />
            <div className="container max-w-4xl mx-auto p-4 pt-0">
              <ComposeMessage
                placeholder="Ask Anything, use + to add resources"
                sendMessage={sendMessage}
                stopGeneration={stopGeneration}
                isLoading={isLoading}
              />
            </div>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
