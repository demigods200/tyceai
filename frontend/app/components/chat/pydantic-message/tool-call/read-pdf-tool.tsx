import { useEffect, useMemo, useState } from "react"
import { getDocumentMetadata } from "@/services/allServices"
import { IconFileText } from "@tabler/icons-react"

import { Tooltip, TooltipContent, TooltipTrigger } from "../../../ui/tooltip"
import type { CommonProps, ToolCallPart } from "../types"

export default function ReadPdfToolCall({ isLast, isLoading, args }: CommonProps & ToolCallPart) {
  const documentId = useMemo(() => String(args?.document_id ?? ""), [args?.document_id])
  const pages = useMemo(() => args?.pages as number[] | undefined, [args?.pages])
  const [docPath, setDocPath] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function run() {
      // UUID is 36 chars: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
      if (!documentId || documentId.length !== 36) {
        setLoading(false)
        return
      }
      try {
        const metadata = await getDocumentMetadata(documentId)
        if (!cancelled) setDocPath(metadata?.virtual_path)
      } catch {
        if (!cancelled) setDocPath(undefined)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [documentId])

  const displayName = useMemo(() => {
    if (loading) return "..."
    if (!docPath) return "document"
    const parts = String(docPath).split("/").filter(Boolean)
    return parts.at(-1) || "document"
  }, [docPath, loading])

  const pagesLabel = useMemo(() => {
    if (!pages || pages.length === 0) return null
    if (pages.length === 1) return `page ${pages[0]}`
    const sorted = [...pages].sort((a, b) => a - b)
    const isConsecutive = sorted.every((p, i) => i === 0 || p === sorted[i - 1] + 1)
    if (isConsecutive) return `pages ${sorted[0]}-${sorted[sorted.length - 1]}`
    return `${pages.length} pages`
  }, [pages])

  const isActivelyLoading = isLoading && isLast

  return (
    <div data-testid="read-pdf-tool-message" className="w-full px-4 mt-1 overflow-hidden">
      <div className="flex items-center text-sm text-gray-500">
        <IconFileText className="size-4 mr-1.5 shrink-0" />
        <span className="shrink-0">Read{isActivelyLoading ? "ing" : ""}</span>
        <Tooltip>
          <TooltipTrigger className="ml-1 w-0 grow truncate font-semibold text-left">{displayName}</TooltipTrigger>
          <TooltipContent side="top" className="max-w-sm">
            <div>{docPath || displayName}</div>
            {pagesLabel && <div className="text-gray-400 mt-0.5">{pagesLabel}</div>}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
