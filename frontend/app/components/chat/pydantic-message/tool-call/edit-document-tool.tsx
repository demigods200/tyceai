import { useState } from "react"
import useMessageStream from "@/hooks/use-message-stream"
import { IconCode, IconEditCircle, IconEye, IconLoader2, IconSelector } from "@tabler/icons-react"
import DOMPurify from "dompurify"

import EditorPreview from "@/components/editor/editor-preview"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"
import type { CommonProps, ModelMessage, ToolCallPart } from "../types"

const isLocalEnvironment =
  import.meta.env.VITE_ENVIRONMENT === "local" && import.meta.env.VITE_SHOW_DEV_PREVIEWS === "true"

type EditDocumentArgs = {
  document_id: string | null
  document_path: string | null
  node_ids: string[]
  operation: "insert_after" | "replace" | "delete"
  content: string
  content_to_remove?: string
}

type ViewMode = "input" | "toolcall" | "rendered"

type RenderedContentProps = {
  operation?: "insert_after" | "replace" | "delete"
  content: string
  contentToRemove?: string
}

function RenderedContent({ operation, content, contentToRemove }: RenderedContentProps) {
  const isDelete = operation === "delete"
  const displayContent = isDelete ? contentToRemove : content

  if (!displayContent) {
    return null
  }

  return (
    <EditorPreview
      className={cn(
        "max-w-[100cqi] px-6 py-4 rounded-xl [*]:border [*]:border-transparent",
        isDelete ? "bg-red-100" : "bg-green-200",
      )}>
      {displayContent}
    </EditorPreview>
  )
}

export default function EditDocumentTool(
  props: CommonProps & ToolCallPart<EditDocumentArgs> & { parentMessage?: ModelMessage },
) {
  const { args, isLast, parentMessage } = props
  const [open, setOpen] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>("rendered")
  const documentContext = parentMessage?.document_context || ""

  useMessageStream({
    ...props,
    onStreamStart() {
      setOpen(true)
    },
    onStreamEnd() {
      setOpen(false)
    },
  })

  const document_id = args?.document_id
  const newContent = DOMPurify.sanitize(args?.content ?? "")
  const fileName = args?.document_path?.split("/").at(-1) ?? ""

  // In production, hide when not last. In local dev, always show for debugging
  if (!isLast && !isLocalEnvironment) {
    return null
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "group w-full rounded-2xl py-1 px-2 transition-all data-[state=open]:mb-2",
        isLocalEnvironment
          ? "bg-purple-50 border border-purple-200 data-[state=open]:bg-purple-100"
          : "data-[state=open]:bg-neutral-50",
      )}>
      <div className="flex w-full gap-2 px-1 items-center transition-all text-sm text-gray-500">
        <IconEditCircle className="size-4" />
        <span className="inline-flex items-center gap-1 text-sm text-gray-700 truncate flex-1">
          {document_id ? (
            <>
              Editing <span className="font-semibold">{fileName}</span>
            </>
          ) : (
            <>
              Creating <span className="font-semibold">New Document.tc</span>
            </>
          )}
          <IconLoader2 className="animate-spin size-4" />
        </span>
        <div className="flex items-center gap-1">
          <CollapsibleTrigger asChild>
            <Button size="icon" variant="ghost" className="size-8">
              <IconSelector />
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent className="flex flex-col text-sm text-gray-500 overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out">
        {args?.node_ids && args.node_ids.length > 0 && (
          <div className="w-full group relative rounded-2xl my-2">
            {isLocalEnvironment ? (
              <>
                <div className="flex items-center gap-2 px-2 py-1 mt-2">
                  <Button
                    size="sm"
                    variant={viewMode === "input" ? "default" : "ghost"}
                    onClick={() => setViewMode("input")}
                    className="h-7 text-xs">
                    Input
                  </Button>
                  <Button
                    size="sm"
                    variant={viewMode === "toolcall" ? "default" : "ghost"}
                    onClick={() => setViewMode("toolcall")}
                    className="h-7 text-xs">
                    ToolCall
                  </Button>
                  <Button
                    size="sm"
                    variant={viewMode === "rendered" ? "default" : "ghost"}
                    onClick={() => setViewMode("rendered")}
                    className="h-7 text-xs">
                    Output
                  </Button>
                </div>
                {viewMode === "input" ? (
                  documentContext ? (
                    <div className="bg-gray-900 text-gray-100 px-6 py-4 rounded-xl overflow-x-auto">
                      <div className="text-xs font-mono mb-2 text-gray-400">
                        <div className="font-semibold mb-1">Input Document Context (Fed to LLM):</div>
                      </div>
                      <pre className="text-xs font-mono whitespace-pre-wrap break-words">{documentContext}</pre>
                    </div>
                  ) : (
                    <div className="bg-amber-50 text-amber-900 px-6 py-4 rounded-xl border border-amber-200">
                      <p className="text-sm">
                        Input document context is not available. The document might not have been included in the
                        request.
                      </p>
                    </div>
                  )
                ) : viewMode === "toolcall" ? (
                  <div className="bg-gray-900 text-gray-100 px-6 py-4 rounded-xl overflow-x-auto">
                    <div className="text-xs font-mono mb-2 text-gray-400">
                      <div className="mb-1">
                        <span className="font-semibold">Operation:</span> {args.operation}
                      </div>
                      <div className="mb-1">
                        <span className="font-semibold">Node IDs:</span> {args.node_ids.join(", ")}
                      </div>
                      <div className="mb-3">
                        <span className="font-semibold">Document:</span> {document_id || "New Document"}
                      </div>
                      {args.operation !== "delete" && <div className="font-semibold mb-1">HTML Content:</div>}
                    </div>
                    {args.operation === "delete" ? (
                      <div className="text-sm text-red-400">Deleting content at these nodes</div>
                    ) : (
                      <pre className="text-xs font-mono whitespace-pre-wrap break-words">{args.content}</pre>
                    )}
                  </div>
                ) : (
                  <RenderedContent
                    operation={args.operation}
                    content={newContent}
                    contentToRemove={args.content_to_remove}
                  />
                )}
              </>
            ) : (
              <RenderedContent
                operation={args.operation}
                content={newContent}
                contentToRemove={args.content_to_remove}
              />
            )}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
