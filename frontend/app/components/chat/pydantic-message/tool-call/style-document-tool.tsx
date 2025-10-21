import { useState } from "react"
import useMessageStream from "@/hooks/use-message-stream"
import useWorkspace from "@/hooks/use-workspace"
import { IconCode, IconFileText, IconLoader2, IconPalette, IconSelector } from "@tabler/icons-react"

import EditorPreview from "@/components/editor/editor-preview"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { waitForDocument } from "@/lib/tiptap"
import type { CommonProps, ToolCallPart } from "../types"

type StyleDocumentArgs = {
  document_id: string | null
  document_path: string | null
  css: string
  explanation: string
}

export default function StyleDocumentTool(props: CommonProps & ToolCallPart<StyleDocumentArgs>) {
  const { args, isLast, isLoading } = props
  const { openTab } = useWorkspace()
  const [open, setOpen] = useState(false)
  const [viewMode, setViewMode] = useState<"explanation" | "css">("explanation")

  const suffix = isLoading && isLast ? "ing" : "ed"
  const document_id = args?.document_id
  const fileName = args?.document_path?.split("/").at(-1) ?? ""

  async function applyStyle() {
    if (!args?.css) {
      return
    }
    try {
      openTab({ documentId: document_id, mode: "both" })
      const editor = await waitForDocument(args?.document_id ?? undefined, 5_000)
      editor.commands.applyStyle(args.css)
    } catch (error) {
      console.error("Failed to apply style:", error)
    }
  }

  useMessageStream({
    ...props,
    onStreamStart() {
      setOpen(true)
    },
    onStreamEnd() {
      applyStyle()
      setOpen(false)
    },
  })

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="group w-full data-[state=open]:bg-neutral-50 rounded-2xl py-1 px-2 transition-all data-[state=open]:mb-2">
      <CollapsibleTrigger className="flex w-full gap-2 px-1 items-center transition-all text-sm text-gray-500">
        <IconPalette className="size-4" />
        <span className="inline-flex items-center gap-1 text-sm text-gray-700 truncate flex-1">
          {document_id ? (
            <>
              Styl{suffix} <span className="font-semibold">{fileName}</span>
            </>
          ) : (
            <>
              Styl{suffix} <span className="font-semibold">New Document</span>
            </>
          )}
          {isLoading && isLast && <IconLoader2 className="animate-spin size-4" />}
        </span>
        <div>
          <Button size="icon" variant="ghost" className="size-8">
            <IconSelector />
          </Button>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col text-sm text-gray-700 overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up ease-in-out">
        {(args?.explanation || args?.css) && (
          <div className="w-full my-2">
            <div className="mx-4 mb-2 flex gap-2">
              <Button
                size="sm"
                variant={viewMode === "explanation" ? "default" : "outline"}
                onClick={(e) => {
                  e.stopPropagation()
                  setViewMode("explanation")
                }}
                className="flex items-center gap-1.5">
                <IconFileText className="size-4" />
                Explanation
              </Button>
              <Button
                size="sm"
                variant={viewMode === "css" ? "default" : "outline"}
                onClick={(e) => {
                  e.stopPropagation()
                  setViewMode("css")
                }}
                className="flex items-center gap-1.5">
                <IconCode className="size-4" />
                CSS
              </Button>
            </div>
            {viewMode === "explanation" ? (
              <EditorPreview className="mx-4 px-4 py-3 bg-white border border-gray-200 rounded-xl max-h-64 overflow-y-auto">
                {args.explanation || "No explanation provided"}
              </EditorPreview>
            ) : (
              <div className="mx-4 px-4 py-3 bg-white border border-gray-200 rounded-xl max-h-64 overflow-y-auto">
                <pre className="text-xs font-mono whitespace-pre-wrap">{args.css || "No CSS provided"}</pre>
              </div>
            )}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
