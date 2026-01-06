import { Fragment, useCallback, useEffect, useRef, useState } from "react"
import { EditMessageProvider } from "@/contexts/edit-message-context"
import { useChat } from "@/hooks/use-chat"
import { useWorkspaceStore } from "@/stores/workspace-store"
import {
  IconBaselineDensitySmall,
  IconChevronDown,
  IconChevronRight,
  IconFile,
  IconLink,
  IconPaperclip,
  IconPlus,
  IconX,
} from "@tabler/icons-react"
import clsx from "clsx"
import type { ImperativePanelGroupHandle } from "react-resizable-panels"
import { useLocation, useNavigate } from "react-router"

import ComposeMessage from "@/components/chat/compose-message"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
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
        <table className="text-sm min-w-max table-fixed">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="w-10 px-2 py-3"></th>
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
              <Fragment key={project.id}>
                <ProjectRow
                  project={project}
                  isExpanded={expandedRow === project.id}
                  onToggle={() => setExpandedRow(expandedRow === project.id ? null : project.id)}
                />
                {expandedRow === project.id && <ExpandedRow project={project} />}
              </Fragment>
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
        isExpanded && "bg-gray-50 border-b-0",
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

function ExpandedRow({ project }: { project: TabularProject }) {
  const { documents, summary, estimations, actuals } = project
  const [isPdfDialogOpen, setIsPdfDialogOpen] = useState(false)

  return (
    <>
      <tr className="bg-gray-50 border-b border-gray-200">
        <td colSpan={11} className="p-0">
          <div className="border-t border-gray-200 py-6 px-8">
            <div className="grid grid-cols-4 gap-8 max-w-7xl">
              {/* Project Documents */}
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-4">Project Documents</h3>
                <div className="space-y-2.5">
                  {documents
                    .filter((doc) => doc.category === "Estimations")
                    .map((doc) => (
                      <DocumentItem key={doc.name} name={doc.name} source={doc.source} category={doc.category} />
                    ))}
                  {documents
                    .filter((doc) => doc.category === "Other" && doc.name.includes("Pricing"))
                    .map((doc) => (
                      <DocumentItem key={doc.name} name={doc.name} category={doc.category} />
                    ))}
                  {documents
                    .filter((doc) => doc.category === "Actuals")
                    .map((doc) => (
                      <DocumentItem key={doc.name} name={doc.name} source={doc.source} category={doc.category} />
                    ))}
                  {documents
                    .filter((doc) => doc.category === "Other" && doc.name.includes("Receipt"))
                    .map((doc) => (
                      <DocumentItem key={doc.name} name={doc.name} category={doc.category} />
                    ))}
                </div>
                <button className="flex items-center gap-1.5 text-sm text-gray-500 mt-5 hover:text-gray-700">
                  <IconLink className="size-4" />
                  <span>Link more Documents</span>
                </button>
                <Button variant="primary" size="sm" className="mt-5">
                  Apply
                </Button>
              </div>

              {/* Summary */}
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-4">Summary</h3>
                <p className="text-sm text-gray-600 mb-6 leading-relaxed">{summary.description}</p>
                <div className="space-y-3.5 text-sm">
                  <DataRow label="Completion Date" value={summary.completionDate} />
                  <DataRow label="Total square footage" value={summary.totalSquareFootage} />
                  <DataRow label="Total price estimated" value={summary.totalPriceEstimated} />
                  <DataRow label="Margin estimated" value={summary.marginEstimated} />
                  <DataRow label="Actual price" value={summary.actualPrice} />
                  <DataRow label="Actual Margin" value={summary.actualMargin} />
                  <div className="pt-2 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Variance:</span>
                      <span className={cn(summary.priceVariance.startsWith("+") ? "text-green-600" : "text-red-500")}>
                        Price {summary.priceVariance}
                      </span>
                    </div>
                    <div className="flex justify-end">
                      <span className={cn(summary.marginVariance.startsWith("+") ? "text-green-600" : "text-red-500")}>
                        Margin {summary.marginVariance}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Estimations Card */}
              <DataCard
                title="Estimations"
                source={estimations.source}
                rows={[
                  { label: "Date", value: estimations.date },
                  { label: "Estimated price", value: estimations.estimatedPrice },
                  { label: "Estimated cost", value: estimations.estimatedCost },
                  { label: "Project Margin", value: estimations.projectMargin },
                  { label: "Labor cost", value: estimations.laborCost },
                  { label: "Equipment cost", value: estimations.equipmentCost },
                  { label: "Bill of Materials", value: estimations.billOfMaterials },
                  { label: "Price per Square Foot", value: estimations.pricePerSquareFoot },
                ]}
                onOpen={() => setIsPdfDialogOpen(true)}
              />

              {/* Actuals Card */}
              <DataCard
                title="Actuals"
                source={actuals.source}
                rows={[
                  { label: "Date", value: actuals.date },
                  { label: "Revenue", value: actuals.revenue, variance: actuals.revenueVariance },
                  { label: "Total Cost", value: actuals.totalCost, variance: actuals.totalCostVariance },
                  { label: "Gross Profit", value: actuals.grossProfit, variance: actuals.grossProfitVariance },
                  { label: "Gross Margin", value: actuals.grossMargin, variance: actuals.grossMarginVariance },
                ]}
              />
            </div>
          </div>
        </td>
      </tr>

      <Dialog open={isPdfDialogOpen} onOpenChange={setIsPdfDialogOpen}>
        <DialogContent className="max-w-5xl h-[88vh] flex flex-col !p-0 !gap-0 overflow-hidden">
          <DialogHeader>
            <DialogTitle>Pricing.pdf</DialogTitle>
          </DialogHeader>
          <iframe src="/Pricing.pdf" className="w-full flex-1 min-h-0" title="Estimation Document" />
        </DialogContent>
      </Dialog>
    </>
  )
}

interface DocumentItemProps {
  name: string
  source?: string
  category: "Estimations" | "Actuals" | "Other"
}

function DocumentItem({ name, source, category }: DocumentItemProps) {
  const isSourceDocument = category === "Estimations" || category === "Actuals"

  return (
    <div className="flex items-center gap-2.5 px-3 py-3 bg-white rounded-lg border border-gray-200">
      <IconFile className="size-4 text-gray-400 shrink-0" />
      <div className="flex items-center gap-1 flex-1 min-w-0">
        {isSourceDocument ? (
          <>
            <span className="text-sm text-gray-900">{name}:</span>
            <span className="text-sm text-gray-500">{source}</span>
          </>
        ) : (
          <span className="text-sm text-gray-600 truncate">{name}</span>
        )}
      </div>
      <IconChevronDown className="size-4 text-gray-400 shrink-0" />
    </div>
  )
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-gray-600">{label}</span>
      <span className="text-gray-900 font-medium text-right">{value}</span>
    </div>
  )
}

interface DataCardRow {
  label: string
  value: string
  variance?: string
}

interface DataCardProps {
  title: string
  source: string
  rows: DataCardRow[]
  onOpen?: () => void
}

function DataCard({ title, source, rows, onOpen }: DataCardProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-900">{title}:</span>
          <span className="text-sm text-gray-600">{source}</span>
        </div>
        <Button variant="outline" size="sm" className="h-7 text-xs px-3" onClick={onOpen}>
          Open
        </Button>
      </div>
      <div className="space-y-3.5 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-6">
            <span className="text-gray-600">{row.label}</span>
            <span className="text-right">
              <span className="text-gray-900 font-medium">{row.value}</span>
              {row.variance && (
                <span className={cn("ml-1.5", row.variance.startsWith("+") ? "text-green-600" : "text-red-500")}>
                  ({row.variance})
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
