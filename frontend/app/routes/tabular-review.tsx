import { useCallback, useEffect, useRef, useState } from "react"
import { EditMessageProvider } from "@/contexts/edit-message-context"
import { useChat } from "@/hooks/use-chat"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { IconBaselineDensitySmall, IconChevronRight, IconPaperclip, IconPlus, IconX } from "@tabler/icons-react"
import clsx from "clsx"
import type { ImperativePanelGroupHandle } from "react-resizable-panels"
import { useLocation, useNavigate } from "react-router"

import ComposeMessage from "@/components/chat/compose-message"
import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { MOCK_TABULAR_PROJECTS, type TabularProject } from "@/lib/mock-tabular-review"
import { cn } from "@/lib/utils"
import type { Route } from "./+types/tabular-review"
import ChatMessages from "./components/chat-messages"
import DisplaySwitch from "./components/display-switch"

const MIN_TABLE_SIZE = 50
const MAX_TABLE_SIZE = 70

export default function TabularReview(_props: Route.ComponentProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const searchParams = new URLSearchParams(location.search)
  const mode = (searchParams.get("mode") as "both" | "chat" | "editor") ?? "both"
  const chatId = searchParams.get("chatId") ?? ""
  const ref = useRef<ImperativePanelGroupHandle>(null)
  const { sendMessage, isLoading, stopGeneration } = useChat()
  const { setCurrentMode } = useWorkspaceStore()
  const [expandedRow, setExpandedRow] = useState<string | null>(null)

  const isTabularReviewEnabled =
    typeof window !== "undefined" && localStorage.getItem("tabular_review_feature_flag") === "true"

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
  }, [mode, getDefaultSizes, setCurrentMode])

  if (!isTabularReviewEnabled) {
    return (
      <div className="h-full flex items-center justify-center bg-white">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-semibold mb-4">This page does not exist.</h1>
          <Button onClick={() => navigate("/")} variant="primary">
            Go to Home
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <header className="@container flex justify-between h-10">
        {["both", "editor"].includes(mode) && (
          <div className="flex items-center justify-between border-b border-b-gray-200 flex-1 px-4">
            <h1 className="text-sm font-medium">Projects Tabular Review</h1>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="h-8 gap-1">
                <IconBaselineDensitySmall className="size-4" />
                <span className="font-normal">Add Columns</span>
              </Button>
              <Button variant="outline" size="sm" className="h-8 gap-1">
                <img src="/tabular-review.svg" alt="Open" className="size-4" />
                <span className="font-normal">Open</span>
              </Button>
              <Button variant="outline" size="sm" className="h-8 gap-1">
                <IconPlus className="size-4" />
                <span className="font-normal">New</span>
              </Button>
            </div>
          </div>
        )}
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
          id="table"
          order={1}
          defaultSize={mode === "both" ? sizes[0] : mode === "editor" ? 100 : 0}
          minSize={mode === "both" ? MIN_TABLE_SIZE : 0}
          maxSize={mode === "both" ? MAX_TABLE_SIZE : 100}>
          <TabularContent expandedRow={expandedRow} setExpandedRow={setExpandedRow} />
        </ResizablePanel>
        <ResizableHandle className={mode !== "both" ? "hidden" : undefined} />
        <ResizablePanel
          id="chat"
          order={2}
          defaultSize={mode === "both" ? sizes[1] : mode === "chat" ? 100 : 0}
          className={mode === "both" ? "border-l border-l-gray-200" : ""}
          minSize={mode === "both" ? 100 - MAX_TABLE_SIZE : 0}
          maxSize={mode === "both" ? 100 - MIN_TABLE_SIZE : 100}>
          <div id="chat-container" className="pt-0 flex flex-col h-full">
            <EditMessageProvider>
              <ChatMessages chatId={chatId} isStreaming={isLoading} />
              <div className="container max-w-4xl mx-auto p-4 pt-0">
                <ComposeMessage
                  placeholder="Ask Anything, use + to add documents"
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

interface TabularContentProps {
  expandedRow: string | null
  setExpandedRow: (id: string | null) => void
}

function TabularContent({ expandedRow, setExpandedRow }: TabularContentProps) {
  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      <div className="flex-1 overflow-auto">
        <table className="text-sm min-w-max">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="w-8 px-2 py-3"></th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-800 min-w-[200px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>Project Name</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[100px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>Project ID</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[200px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>Project Type</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[150px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>Contract Document</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[130px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>Start Date</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[130px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>End Date</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[120px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>Total Price</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[160px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>Total Square Footage</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[150px] border-r border-gray-200">
                <div className="flex items-center gap-2">
                  <IconBaselineDensitySmall className="size-4 text-gray-400" />
                  <span>Total Labour Hours</span>
                </div>
              </th>
              <th className="text-left pl-3 pr-4 py-3 font-medium text-gray-700 min-w-[120px]">
                <div className="flex items-center gap-2">
                  <IconPlus className="size-4 text-gray-400" />
                  <span>Add Column</span>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {MOCK_TABULAR_PROJECTS.map((project) => (
              <ProjectRow
                key={project.id}
                project={project}
                isExpanded={expandedRow === project.id}
                onToggle={() => setExpandedRow(expandedRow === project.id ? null : project.id)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface ProjectRowProps {
  project: TabularProject
  isExpanded: boolean
  onToggle: () => void
}

function ProjectRow({ project, isExpanded, onToggle }: ProjectRowProps) {
  return (
    <tr
      className={cn(
        "border-b border-gray-200 hover:bg-gray-50 cursor-pointer transition-colors",
        isExpanded && "bg-gray-50",
      )}
      onClick={onToggle}>
      <td className="px-2 py-3">
        <IconChevronRight className={cn("size-4 text-gray-400 transition-transform", isExpanded && "rotate-90")} />
      </td>
      <td className="pl-3 pr-4 py-3 font-medium text-gray-900 border-r border-gray-200">{project.projectName}</td>
      <td className="pl-3 pr-4 py-3 text-gray-600 border-r border-gray-200">{project.projectId}</td>
      <td className="pl-3 pr-4 py-3 border-r border-gray-200">
        <div className="flex flex-wrap gap-1">
          {project.projectType.map((type) => (
            <span key={type} className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs">
              {type}
            </span>
          ))}
        </div>
      </td>
      <td className="pl-3 pr-4 py-3 border-r border-gray-200">
        <div className="flex items-center gap-2 text-gray-600">
          <IconPaperclip className="size-4" />
          <span>{project.contractDocument}</span>
          <IconX className="size-4 text-gray-400 hover:text-gray-600" />
        </div>
      </td>
      <td className="pl-3 pr-4 py-3 text-gray-600 border-r border-gray-200">{project.startDate}</td>
      <td className="pl-3 pr-4 py-3 text-gray-600 border-r border-gray-200">{project.endDate}</td>
      <td className="pl-3 pr-4 py-3 text-gray-600 border-r border-gray-200">{project.totalPrice}</td>
      <td className="pl-3 pr-4 py-3 text-gray-600 border-r border-gray-200">{project.totalSquareFootage}</td>
      <td className="pl-3 pr-4 py-3 text-gray-600 border-r border-gray-200">{project.totalLabourHours}</td>
      <td className="pl-3 pr-4 py-3"></td>
    </tr>
  )
}
