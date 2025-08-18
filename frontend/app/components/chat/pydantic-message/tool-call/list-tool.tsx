import { IconFolderSearch } from "@tabler/icons-react"

import TyceIcon from "@/components/icons/tyce-icon"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolCallPart } from "../types"

export default function ListToolCall(props: CommonProps & ToolCallPart) {
  const isLast = false
  const path = String(props.args?.path ?? "")
  const rawDepth = props.args?.depth
  const depth = rawDepth !== undefined && rawDepth !== null ? Number(rawDepth) : 0
  const showDepth = Number.isFinite(depth) && depth !== 0
  const displayPath = path || "/"
  const filesPath = displayPath.startsWith("documents") ? displayPath.replace(/^documents/, "") : displayPath
  const href = `http://localhost:3000/files${filesPath}`

  return (
    <div
      data-testid="list-tool-message"
      className={cn(
        "flex items-start gap-4 w-full mx-5 mb-3 px-4 pb-0 bg-white backdrop-blur-sm",
        isLast && "min-h-[calc(100dvh_-_300px)]",
      )}>
      <div className="flex items-center text-sm text-gray-500">
        <IconFolderSearch className="size-5 mr-1" />
        <span className="mr-1">Listing files in</span>
        <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
          "{displayPath}"
        </a>
        {showDepth && <span className="ml-2 text-xs text-gray-400">(depth: {depth})</span>}
      </div>
      {props.isLoading && props.isLast && (
        <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
      )}
    </div>
  )
}
