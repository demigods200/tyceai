import { useCallback, useEffect, useRef } from "react"
import { EditMessageProvider } from "@/contexts/edit-message-context"
import { useChat } from "@/hooks/use-chat"
import { useWorkspaceStore } from "@/stores/workspace-store"
import clsx from "clsx"
import type { ImperativePanelGroupHandle } from "react-resizable-panels"
import { useLocation } from "react-router"

import ComposeMessage from "@/components/chat/compose-message"
import Editor from "@/components/editor/Editor"
import EditorTabs from "@/components/editor/EditorTabs"
import { useOnboardingTour } from "@/components/new/onboarding-tour"
import LoadingOverlay from "@/components/ui/loading-overlay"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import type { Route } from "./+types/workspace"
import ChatMessages from "./components/chat-messages"
import DisplaySwitch from "./components/display-switch"

const MIN_EDITOR_SIZE = 50
const MAX_EDITOR_SIZE = 70

export const links: Route.LinksFunction = () => [
  {
    rel: "preconnect",
    href: "https://fonts.googleapis.com",
  },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  // Poppins
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,700;1,400;1,700&display=swap",
  },
  // Oswald
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Oswald:wght@200..700&display=swap",
  },
]

export default function Workspace(_props: Route.ComponentProps) {
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const mode = (searchParams.get("mode") as "both" | "chat" | "editor") ?? "both"
  const chatId = searchParams.get("chatId") ?? ""
  const ref = useRef<ImperativePanelGroupHandle>(null)
  const { sendMessage, isLoading, stopGeneration } = useChat()
  const { setCurrentMode } = useWorkspaceStore()

  const { isSettingUpOnboarding } = useOnboardingTour()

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
    ref.current?.setLayout(sizes)
    setCurrentMode(mode)
  }, [mode, getDefaultSizes])

  if (isSettingUpOnboarding) {
    return <LoadingOverlay text="Setting up your account..." />
  }

  return (
    <div className="flex flex-col">
      <header className="@container flex justify-between h-10">
        {["both", "editor"].includes(mode) && <EditorTabs />}
        <div className={clsx(mode === "chat" && "border-b border-b-gray-200 flex-1 flex justify-end")}>
          <DisplaySwitch
            className="ml-auto"
            setupSizes={(newMode) => {
              const sizes = getDefaultSizes(newMode)
              ref.current?.setLayout(sizes)
            }}
          />
        </div>
      </header>
      <ResizablePanelGroup
        direction="horizontal"
        className="[&>div]:transition-all [&>div]:h-[calc(100dvh_-_40px)]"
        ref={ref}>
        <ResizablePanel
          id="editor"
          order={1}
          defaultSize={mode === "both" ? sizes[0] : mode === "editor" ? 100 : 0}
          minSize={mode === "both" ? MIN_EDITOR_SIZE : 0}
          maxSize={mode === "both" ? MAX_EDITOR_SIZE : 100}>
          <Editor />
        </ResizablePanel>
        <ResizableHandle className={mode !== "both" ? "hidden" : undefined} />
        <ResizablePanel
          id="chat"
          order={2}
          defaultSize={mode === "both" ? sizes[1] : mode === "chat" ? 100 : 0}
          className={mode === "both" ? "border-l border-l-gray-200" : ""}
          minSize={mode === "both" ? 100 - MAX_EDITOR_SIZE : 0}
          maxSize={mode === "both" ? 100 - MIN_EDITOR_SIZE : 100}>
          <div id="chat-container" className="pt-0 flex flex-col h-full">
            <EditMessageProvider>
              <ChatMessages chatId={chatId} isStreaming={isLoading} />
              <div className="container max-w-4xl mx-auto p-4 pt-0">
                <ComposeMessage
                  placeholder="Ask anything, use + button or @ to add documents"
                  sendMessage={sendMessage}
                  stopGeneration={stopGeneration}
                  isLoading={isLoading}
                />
              </div>
            </EditMessageProvider>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
