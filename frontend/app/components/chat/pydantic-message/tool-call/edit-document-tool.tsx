import { useState } from "react"
import useMessageStream from "@/hooks/use-message-stream"
import { IconEditCircle, IconLoader2, IconSelector } from "@tabler/icons-react"
import DOMPurify from "dompurify"

import EditorPreview from "@/components/editor/editor-preview"
import { Button } from "@/components/ui/button"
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
  const { args, isLast } = props
  const [open, setOpen] = useState(false)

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

  console.log("args in edit-document-tool:", args)

  if (!isLast) {
    return null
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="group w-full data-[state=open]:bg-neutral-50 rounded-2xl py-1 px-2 transition-all data-[state=open]:mb-2">
      <CollapsibleTrigger className="flex w-full gap-2 px-1 items-center transition-all text-sm text-gray-500">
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
        <div>
          <Button size="icon" variant="ghost" className="size-8">
            <IconSelector />
          </Button>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col text-sm text-gray-500 overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out">
        {args?.node_id && (
          <div key={args.node_id} className="w-full group relative rounded-2xl my-2">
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
