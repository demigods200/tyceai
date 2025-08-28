import { useEffect, useMemo, useState } from "react"
import { getDocumentMetadata } from "@/services/allServices"
import { IconEye } from "@tabler/icons-react"

import TyceIcon from "@/components/icons/tyce-icon"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolCallPart } from "../types"

export default function ReadToolCall(props: CommonProps & ToolCallPart) {
  const isLast = false
  const documentId = useMemo(() => String(props.args?.document_id ?? ""), [props.args?.document_id])
  const [docPath, setDocPath] = useState<string | undefined>()

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!documentId) return
      try {
        const metadata = await getDocumentMetadata(documentId)
        if (!cancelled) setDocPath(metadata?.virtual_path)
      } catch (e) {
        // swallow; we'll fall back to generic label
        if (!cancelled) setDocPath(undefined)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [documentId])

  const displayName = useMemo(() => {
    if (!docPath) return "document"
    const parts = String(docPath).split("/").filter(Boolean)
    return parts.at(-1) || "document"
  }, [docPath])

  return (
    <div
      data-testid="read-tool-message"
      className={cn(
        "flex items-start gap-4 w-full mx-5 mt-3 px-4 pb-0 bg-white backdrop-blur-sm",
        isLast && "min-h-[calc(100dvh_-_300px)]",
      )}>
      <div className="flex items-center text-sm text-gray-500">
        <IconEye className="size-5 mr-1" />
        <span className="mr-1">Reading</span>
        <a
          href={`/workspace?documentId=${documentId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
          title={docPath || documentId}>
          {displayName}
        </a>
      </div>
      {props.isLoading && props.isLast && (
        <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
      )}
    </div>
  )
}
