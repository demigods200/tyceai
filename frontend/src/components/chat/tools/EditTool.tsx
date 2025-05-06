import { useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
import type { ToolMessage } from "@/types/chat"
import { IconArrowForward } from "@tabler/icons-react"
import { createTwoFilesPatch, diffChars, diffWords } from "diff"
import * as diff2html from "diff2html"

import { Button } from "@/components/ui/button"
import { renderDiff } from "@/lib/aiEditUtils"
import { TyceFile } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import HtmlRenderer from "../HtmlRenderer"

export type ToolMessageProps = ToolMessage & { name: string; args: Record<string, unknown> }

export default function EditTool({ args }: ToolMessageProps) {
  const functionArguments = typeof args === "string" ? JSON.parse(args) : args
  const [isApplying, setIsApplying] = useState(false)
  const addEditOperation = useEditorStore((state) => state.addEditOperation)
  const nodeIds = useEditorStore((state) => state.nodeIds)
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const documentUrl = searchParams.get("documentUrl") ?? "New Document." + TyceFile.Document

  const handleApply = () => {
    setIsApplying(true)
    try {
      const editOperation = {
        node_id: functionArguments.node_id,
        operation_type: functionArguments.operation_type,
        delete_operation_content: functionArguments.delete_operation_content,
        insert_operation_content: functionArguments.insert_operation_content,
      }
      addEditOperation(editOperation)
      const params = new URLSearchParams(searchParams.toString())
      if (params.get("mode") === "chat") {
        params.set("mode", "both")
        router.replace(pathname + "?" + params.toString())
      }
    } catch (error) {
      console.error("Failed to queue edit:", error)
      alert(`Error preparing edit: ${error.message}`)
    } finally {
      setIsApplying(false)
    }
  }

  // Sometimes LLM outputs type=replace operation with empty paragraph <p></p>
  // In that case, we will not show the delete operation in the UI
  const emptyParagraphRegex = /^<p[^>]*>\s*<\/p>$/i
  const isEmptyParagraph = (html: string) => emptyParagraphRegex.test(html)

  const diff = renderDiff({
    inserted: functionArguments.insert_operation_content,
    deleted: functionArguments.delete_operation_content,
  })

  return (
    <div className="my-2 space-y-2">
      <div className={cn("flex item-center text-xs text-[#9D9EB2] gap-1")}>
        <IconArrowForward className="size-4" />
        {documentUrl.split("/").at(-1)}
      </div>
      <div className="bg-[#F7F7F7] rounded-2xl p-4 relative flex flex-col gap-2 items-end">
        <div className="w-full ProseMirror" dangerouslySetInnerHTML={{ __html: diff }}>
          {/* functionArguments.delete_operation_content &&
            !isEmptyParagraph(functionArguments.delete_operation_content) && (
              <div className="bg-[#FFE5E5] overflow-hidden">
                <HtmlRenderer htmlContent={functionArguments.delete_operation_content} />
              </div>
            ) */}
          {/* functionArguments.insert_operation_content && (
            <div className="bg-[#ECFEEC] overflow-hidden">
              <HtmlRenderer htmlContent={functionArguments.insert_operation_content} />
            </div>
          ) */}
        </div>
        <Button
          onClick={handleApply}
          variant="primary"
          disabled={isApplying || !functionArguments.node_id || !nodeIds.includes(functionArguments.node_id)}
          className="rounded-lg">
          {isApplying ? "Queued" : "Apply"}
        </Button>
      </div>
    </div>
  )
}
