import { useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import useMessageStream from "@/hooks/use-message-stream"
import { IconEditCircle, IconLoader2 } from "@tabler/icons-react"
import DOMPurify from "dompurify"

import EditorPreview from "@/components/editor/editor-preview"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolCallPart } from "../types"

type EditDocumentArgs = {
  document_id: string | null
  document_path: string | null
  node_id: string
  operation: "insert" | "replace" | "delete"
  content: string
}

export default function EditDocumentTool(props: CommonProps & ToolCallPart<EditDocumentArgs>) {
  const { args, isLoading, isLast } = props

  const { editor } = useEditorStore()
  const [open, setOpen] = useState(false)

  useMessageStream({
    ...props,
    onStreamStart() {
      setOpen(true)
    },
    onStream() {
      if (!args?.node_id || !args?.operation || !editor) {
        return
      }
      editor.commands.setAIChangeAttr(props.tool_call_id, args.node_id, args.operation)
    },
    onStreamEnd() {
      setOpen(false)
    },
  })

  const suffix = isLoading && isLast ? "ing" : "ed"
  const document_id = args?.document_id
  const newContent = DOMPurify.sanitize(args?.content ?? "")
  const fileName = args?.document_path?.split("/").at(-1)

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="w-full data-[state=open]:bg-[#F7F7F7] rounded-2xl py-2 transition-all data-[state=open]:mb-2">
      <CollapsibleTrigger className="flex gap-2 data-[state=open]:pl-3 items-center transition-all text-sm text-gray-500">
        <IconEditCircle className="size-4" />
        <span className="inline-flex items-center gap-1 text-sm text-gray-700 truncate">
          {document_id ? `Edit${suffix} ${fileName}` : `Creat${suffix} New Document`}
          {isLoading && isLast && <IconLoader2 className="inline size-4 animate-spin" />}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="text-sm text-gray-500 overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out">
        {args?.node_id && (
          <div key={args.node_id} className="w-full group relative p-2 rounded-2xl">
            {newContent && (
              <EditorPreview
                className={cn("max-w-[100cqi] bg-green-200 px-6 py-4 rounded-xl [*]:border [*]:border-transparent")}>
                {newContent}
              </EditorPreview>
            )}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
