import useMessageStream from "@/hooks/use-message-stream"
import useWorkspace from "@/hooks/use-workspace"
import { useTabStore } from "@/stores/workspace-store"
import { IconCopy, IconEditCircle, IconLoader2, IconSelector } from "@tabler/icons-react"
import DOMPurify from "dompurify"
import { useSearchParams } from "react-router"

import EditorPreview from "@/components/editor/editor-preview"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { waitForDocument } from "@/lib/tiptap"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolReturnPart } from "../types"

export default function EditDocumentTool(props: CommonProps & ToolReturnPart) {
  const { openTab } = useWorkspace()
  const { currentTab } = useTabStore()
  const [searchParams] = useSearchParams()
  const mode = searchParams.get("mode")
  const { document_id, document_path, operation, node_id, content, content_to_remove } = props.content

  async function applyEdit() {
    try {
      if (currentTab?.documentId !== document_id || mode !== "both") {
        openTab({ documentId: document_id, mode: "both" })
      }
      const editor = await waitForDocument(document_id ?? undefined, 5_000)
      editor.commands.enableTrackChanges()
      editor.commands.applyContent(props.tool_call_id, node_id, operation, content)
      editor.commands.disableTrackChanges()
    } catch (error) {
      console.error("Failed to apply edit:", error)
    }
  }

  useMessageStream({
    ...props,
    onStreamEnd: applyEdit,
  })

  const fileName = document_path?.split("/").at(-1)
  const newContent = DOMPurify.sanitize(content ?? "")

  return (
    <Collapsible className="group w-full data-[state=open]:bg-neutral-50 rounded-2xl py-1 px-2 transition-all data-[state=open]:mb-2">
      <div className="flex w-full gap-2 px-1 items-center transition-all text-sm text-gray-500">
        <IconEditCircle className="size-4" />
        <span className="inline-flex items-center gap-1 text-sm text-gray-700 truncate flex-1">
          {document_id ? (
            <>
              Edited <span className="font-semibold">{fileName}</span>
            </>
          ) : (
            <>
              Created <span className="font-semibold">New Document.tc</span>
            </>
          )}
        </span>
        <div>
          {newContent && (
            <Button
              size="icon"
              variant="ghost"
              className="size-8 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity"
              onClick={async () => {
                const clipboardItem = new ClipboardItem({
                  "text/html": new Blob([newContent], { type: "text/html" }),
                })
                await navigator.clipboard.write([clipboardItem])
              }}>
              <IconCopy />
            </Button>
          )}
          <CollapsibleTrigger asChild>
            <Button size="icon" variant="ghost" className="size-8">
              <IconSelector />
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent className="flex flex-col text-sm text-gray-500 overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out">
        {node_id && (
          <>
            {operation === "delete" ? (
              content_to_remove ? (
                <div key={node_id} className="w-full group relative rounded-2xl my-2">
                  <div className="text-xs font-semibold text-gray-600 mb-2 px-2">Content to Delete:</div>
                  <EditorPreview
                    className={cn("max-w-[100cqi] bg-red-100 px-6 py-4 rounded-xl [*]:border [*]:border-transparent")}>
                    {DOMPurify.sanitize(content_to_remove)}
                  </EditorPreview>
                </div>
              ) : (
                <div className="w-full rounded-2xl my-2 bg-red-50 border border-red-200 px-6 py-4">
                  <p className="text-sm text-red-900">Content has been marked for deletion</p>
                </div>
              )
            ) : (
              newContent && (
                <div key={node_id} className="w-full group relative rounded-2xl my-2">
                  <EditorPreview
                    className={cn(
                      "max-w-[100cqi] bg-green-200 px-6 py-4 rounded-xl [*]:border [*]:border-transparent",
                    )}>
                    {newContent}
                  </EditorPreview>
                </div>
              )
            )}
            <Button className="self-end" variant="primary" size="sm" onClick={applyEdit}>
              Apply
            </Button>
          </>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
