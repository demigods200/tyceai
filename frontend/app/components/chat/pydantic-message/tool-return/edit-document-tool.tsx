import { useState } from "react"
import useMessageStream from "@/hooks/use-message-stream"
import useWorkspace from "@/hooks/use-workspace"
import { useWorkspaceStore } from "@/stores/workspace-store"
import type { Edit } from "@/tiptap/extensions/AIChanges"
import { getRangeByNodeId } from "@/tiptap/extensions/UniqueID/utils"
import { IconCopy, IconEditCircle, IconLoader2, IconSelector, IconWand } from "@tabler/icons-react"
import DOMPurify from "dompurify"
import { useSearchParams } from "react-router"
import { toast } from "sonner"

import EditorPreview from "@/components/editor/editor-preview"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { waitForDocument } from "@/lib/tiptap"
import type { CommonProps, ToolReturnPart } from "../types"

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

  return <p className="text-sm text-gray-500">Something went wrong.</p>
}

export default function EditDocumentTool(props: CommonProps & ToolReturnPart) {
  const { openTab } = useWorkspace()
  const { currentTab, autoApply } = useWorkspaceStore()
  const [isApplying, setIsApplying] = useState(false)
  const [searchParams] = useSearchParams()
  const mode = searchParams.get("mode")
  const isStreaming = props.isLast && props.isLoading
  const {
    document_id,
    document_path,
    edit,
    edits: legacyEdits,
  } = (props.content || {}) as {
    document_id?: string
    document_path?: string
    edit?: Edit // New format: single edit per tool call
    edits?: Edit[] // Legacy format: for backward compatibility, remove by March 2026
  }

  // Normalize to array: support both new single edit and legacy edits array
  const edits: Edit[] = edit ? [edit] : (legacyEdits ?? [])

  async function applyEdit() {
    try {
      setIsApplying(true)
      if (!edits || edits.length === 0) {
        console.warn("No edits to apply")
        return
      }

      // For existing documents: open the specific document if it's not already open
      if (document_id) {
        if (currentTab?.documentId !== document_id || mode !== "both") {
          openTab({ documentId: document_id, mode: "both" })
          // Allow React to complete render cycle and run effects before polling, but need to refactor for race condition instead of waiting/polling with waitforDocument
          await new Promise((resolve) => setTimeout(resolve, 100))
        }
      } else {
        // For new document generation: only open a new tab if no tab is currently open
        if (!currentTab || mode !== "both" || currentTab.documentId) {
          openTab({ documentId: undefined, mode: "both" })
          // Allow React to complete render cycle and run effects before polling, but need to refactor for race condition instead of waiting/polling with waitforDocument
          await new Promise((resolve) => setTimeout(resolve, 100))
        }
      }

      const editor = await waitForDocument(document_id ?? undefined, 5_000)

      // Filter out edits with missing nodes and collect them for error reporting
      const validEdits: { edit: Edit; pos: number }[] = []
      const invalidEdits: string[] = []

      const isEmptyDocument = !editor.state.doc.textContent
      for (const edit of edits) {
        if (isEmptyDocument && edit.operation !== "delete") {
          validEdits.push({ edit, pos: 1 })
          continue
        }

        const range = getRangeByNodeId(editor.state, edit.node_id)
        if (range) {
          validEdits.push({ edit, pos: range.from })
        } else {
          invalidEdits.push(edit.node_id)
        }
      }

      if (invalidEdits.length > 0) {
        console.error(`Cannot find nodes with ids: ${invalidEdits.join(", ")}`)
        toast.error(`${invalidEdits.length} edits could not be applied`)
      }

      // Sort valid edits by position (highest first) to prevent position invalidation
      // Edits at later positions don't affect earlier positions when applied in reverse order
      const sortedEdits = validEdits.sort((a, b) => b.pos - a.pos).map((item) => item.edit)
      const firstEdit = sortedEdits.at(0)
      if (firstEdit) {
        document.getElementById(firstEdit.node_id)?.scrollIntoView({ behavior: "smooth" })
      }

      editor.commands.enableTrackChanges()
      editor
        .chain()
        .command(({ commands }) => {
          for (const edit of sortedEdits) {
            commands.applyEdit(props.tool_call_id, edit)
          }
          return true
        })
        .run()
      editor.commands.disableTrackChanges()
    } catch (error) {
      console.error("Failed to apply edit:", error)
    } finally {
      setIsApplying(false)
    }
  }

  async function copyAllEdits() {
    try {
      if (!edits || edits.length === 0) {
        console.warn("No edits to copy")
        return
      }

      const allContent = edits
        .filter((edit) => edit.content && (edit.operation === "insert_after" || edit.operation === "replace"))
        .map((edit) => edit.content)
        .join("")

      if (!allContent) {
        toast.error("No content to copy")
        return
      }

      const clipboardItem = new ClipboardItem({
        "text/html": new Blob([allContent], { type: "text/html" }),
      })
      await navigator.clipboard.write([clipboardItem])
      toast.success("Copied to clipboard")
    } catch (error) {
      console.error("Failed to copy:", error)
      toast.error("Failed to copy to clipboard")
    }
  }

  useMessageStream({
    ...props,
    onStreamEnd: autoApply ? applyEdit : undefined,
  })

  const fileName = document_path?.split("/").at(-1)

  return (
    <Collapsible className="@container group w-full bg-neutral-100 rounded-2xl py-1 px-2 transition-all mb-2">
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
        <div className="flex ml-3 gap-1 items-center">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-7 px-2 disabled:opacity-50"
                  onClick={applyEdit}
                  disabled={isStreaming || !edits || edits.length === 0 || isApplying}>
                  {isApplying ? <IconLoader2 className="animate-spin" /> : <IconWand />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Apply edits</p>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  onClick={copyAllEdits}
                  disabled={!edits || edits.length === 0}>
                  <IconCopy className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Copy edits</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <CollapsibleTrigger asChild>
            <Button size="icon" variant="ghost" className="size-8">
              <IconSelector />
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent className="flex flex-col text-sm text-gray-500 max-h-128 overflow-y-auto data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out overscroll-auto">
        {edits && edits.length > 0 ? (
          <div className="space-y-2 my-2">
            {edits.map((edit, index) => (
              <div key={index} className="w-full group relative rounded-2xl">
                <RenderedContent edit={edit} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500 p-2">Edits were not generated for this message.</p>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
