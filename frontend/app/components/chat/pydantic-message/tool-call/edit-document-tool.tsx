import { useState } from "react"
import useMessageStream from "@/hooks/use-message-stream"
import type { Edit } from "@/tiptap/extensions/AIChanges"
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
  edit?: Edit // New format: single Edit object
  // Legacy format for backward compatibility
  edits?: Edit[]
}

type ViewMode = "input" | "toolcall" | "rendered"

function RenderedContent({ edit }: { edit: Edit }) {
  const isDelete = edit.operation === "delete"
  const isReplace = edit.operation === "replace"
  const isInsertAfter = edit.operation === "insert_after"
  let content_to_remove = edit.content_to_remove
  let content = edit.content

  if (content?.startsWith("<tr")) {
    content = `<table>${edit.content}</table>`
  }

  if (content_to_remove?.startsWith("<tr")) {
    content_to_remove = `<table>${edit.content_to_remove}</table>`
  }

  // For replace: show both old (red) and new (green)
  if (isReplace) {
    return (
      <div className="space-y-0">
        {content_to_remove && (
          <EditorPreview className="max-w-[100cqi] bg-red-200 px-6 py-4 rounded-t-xl [*]:border [*]:border-transparent overflow-x-auto break-words">
            {DOMPurify.sanitize(content_to_remove)}
          </EditorPreview>
        )}
        {content && (
          <EditorPreview className="max-w-[100cqi] bg-green-200 px-6 py-4 rounded-b-xl [*]:border [*]:border-transparent overflow-x-auto break-words">
            {DOMPurify.sanitize(content)}
          </EditorPreview>
        )}
      </div>
    )
  }

  // For delete: show only old content (red)
  if (isDelete && content_to_remove) {
    return (
      <EditorPreview className="max-w-[100cqi] bg-red-200 px-6 py-4 rounded-xl [*]:border [*]:border-transparent overflow-x-auto break-words">
        {DOMPurify.sanitize(content_to_remove)}
      </EditorPreview>
    )
  }

  // For insert_after: show only new content (green)
  if (isInsertAfter && content) {
    return (
      <EditorPreview className="max-w-[100cqi] bg-green-200 px-6 py-4 rounded-xl [*]:border [*]:border-transparent overflow-x-auto break-words">
        {DOMPurify.sanitize(content)}
      </EditorPreview>
    )
  }

  return null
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
  const document_path = args?.document_path
  const fileName = args?.document_path?.split("/").at(-1) ?? ""

  // Normalize to array: support both new single edit object and legacy edits array
  const edits: Edit[] = args?.edit ? [args.edit] : (args?.edits ?? [])

  // In production, hide when not last. In local dev, always show for debugging
  if (!isLast && !isLocalEnvironment) {
    return null
  }

  const isLoading = props.isLoading && isLast

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "@container group w-full rounded-2xl py-1 px-2 transition-all data-[state=open]:mb-2",
        isLocalEnvironment ? "bg-purple-50 border border-purple-200 data-[state=open]:bg-purple-100" : "bg-neutral-100",
      )}>
      <div className="flex w-full gap-2 px-1 items-center transition-all text-sm text-gray-500">
        <IconEditCircle className="size-4" />
        <span className="inline-flex items-center gap-1 text-sm text-gray-700 truncate flex-1">
          {document_id ? (
            <>
              Edit{isLoading ? "ing" : "ed"} <span className="font-semibold">{fileName}</span>
            </>
          ) : (
            <>
              Creat{isLoading ? "ing" : "ed"} <span className="font-semibold">New Document.tc</span>
            </>
          )}
          {isLoading && <IconLoader2 className="animate-spin size-4" />}
        </span>
        <div className="flex items-center gap-1">
          <CollapsibleTrigger asChild>
            <Button size="icon" variant="ghost" className="size-8">
              <IconSelector />
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent className="flex flex-col text-sm text-gray-500 max-h-128 overflow-scroll data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out">
        {edits.length > 0 && (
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
                        <span className="font-semibold">Document ID:</span> {`${document_id}`}
                      </div>
                      <div className="mb-1">
                        <span className="font-semibold">Document Path:</span> {document_path}
                      </div>
                    </div>
                    <div className="space-y-4">
                      {edits.map((edit, index) => (
                        <div key={index} className="pt-1">
                          <div className="text-xs font-mono mb-2 text-gray-400">
                            <div className="mb-1">
                              <span className="font-semibold">Operation:</span> {edit.operation}
                            </div>
                            <div className="mb-1">
                              <span className="font-semibold">Node ID:</span> {edit.node_id}
                            </div>
                          </div>
                          {edit.operation === "delete" ? (
                            <div className="text-sm text-red-400">Deleting content at this node</div>
                          ) : (
                            edit.content && (
                              <>
                                <div className="text-xs font-mono mb-1 text-gray-400 font-semibold">HTML Content:</div>
                                <pre className="text-xs font-mono whitespace-pre-wrap break-words">{edit.content}</pre>
                              </>
                            )
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {edits.map((edit, index) => (
                      <RenderedContent key={index} edit={edit} />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                {edits.map((edit, index) => (
                  <RenderedContent key={index} edit={edit} />
                ))}
              </div>
            )}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
