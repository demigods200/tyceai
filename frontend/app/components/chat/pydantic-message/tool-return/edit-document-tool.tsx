import useMessageStream from "@/hooks/use-message-stream"
import useWorkspace from "@/hooks/use-workspace"
import { useTabStore } from "@/stores/workspace-store"
import type { Edit } from "@/tiptap/extensions/AIChanges"
import { IconCopy, IconEditCircle, IconLoader2, IconSelector } from "@tabler/icons-react"
import DOMPurify from "dompurify"
import { useSearchParams } from "react-router"

import EditorPreview from "@/components/editor/editor-preview"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { waitForDocument } from "@/lib/tiptap"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolReturnPart } from "../types"

function RenderedContent({ edit }: { edit: Edit }) {
  const isDelete = edit.operation === "delete"
  const displayContent = isDelete ? edit.content_to_remove : edit.content

  if (!displayContent) {
    return <p className={cn("text-sm", isDelete ? "text-red-900" : "text-green-900")}>Something went wrong.</p>
  }

  const sanitizedContent = DOMPurify.sanitize(displayContent)

  return (
    <EditorPreview
      className={cn(
        "max-w-[100cqi] px-6 py-4 rounded-xl [*]:border [*]:border-transparent",
        isDelete ? "bg-red-100" : "bg-green-200",
      )}>
      {sanitizedContent}
    </EditorPreview>
  )
}

export default function EditDocumentTool(props: CommonProps & ToolReturnPart) {
  const { openTab } = useWorkspace()
  const { currentTab } = useTabStore()
  const [searchParams] = useSearchParams()
  const mode = searchParams.get("mode")
  const { document_id, document_path, edits } = props.content as {
    document_id: string
    document_path: string
    edits: Edit[]
  }

  async function applyEdit() {
    try {
      if (currentTab?.documentId !== document_id || mode !== "both") {
        openTab({ documentId: document_id, mode: "both" })
      }
      const editor = await waitForDocument(document_id ?? undefined, 5_000)

      // Sort edits by document position and apply in reverse order (highest position first)
      // This prevents position invalidation: edits at later positions don't affect earlier positions
      const sortedEdits = [...edits].sort((a, b) => {
        const rangeA = editor.$doc.querySelector(`[id="${a.node_id}"]`)
        const rangeB = editor.$doc.querySelector(`[id="${b.node_id}"]`)
        if (!rangeA || !rangeB) return 0
        return rangeB.pos - rangeA.pos // Sort descending (highest position first)
      })

      editor.commands.enableTrackChanges()
      for (const edit of sortedEdits) {
        editor.commands.applyEdit(props.tool_call_id, edit)
      }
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

  return (
    <Collapsible className="group w-full data-[state=open]:bg-neutral-50 rounded-2xl py-1 px-2 transition-all data-[state=open]:mb-2">
      <div className="flex w-full gap-2 px-1 items-center transition-all text-sm text-gray-500">
        <IconEditCircle className="size-4" />
        <span className="inline-flex items-center gap-1 text-sm text-gray-700 truncate flex-1">
          {document_id ? (
            <>
              Edited <span className="font-semibold">{fileName}</span> ({edits.length} edit{edits.length > 1 ? "s" : ""}
              )
            </>
          ) : (
            <>
              Created <span className="font-semibold">New Document.tc</span>
            </>
          )}
        </span>
        <div>
          {/* {newContent && (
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
          )} */}
          <CollapsibleTrigger asChild>
            <Button size="icon" variant="ghost" className="size-8">
              <IconSelector />
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent className="flex flex-col text-sm text-gray-500 overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out">
        {edits && edits.length > 0 && (
          <>
            <div className="space-y-4 my-2">
              {edits.map((edit, index) => (
                <div key={index} className="w-full group relative rounded-2xl">
                  <RenderedContent edit={edit} />
                </div>
              ))}
            </div>
            <Button className="self-end" variant="primary" size="sm" onClick={applyEdit}>
              Apply
            </Button>
          </>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
