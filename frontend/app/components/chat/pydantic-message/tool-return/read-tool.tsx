import { IconBook } from "@tabler/icons-react"

import TyceIcon from "@/components/icons/tyce-icon"
import { cn } from "@/lib/utils"
import type { CommonProps, ToolReturnPart } from "../types"

export default function ReadTool(props: CommonProps & ToolReturnPart) {
  const isLast = false

  let result: Record<string, any> = {}
  try {
    result = typeof props.content === "string" ? JSON.parse(props.content) : (props.content ?? {})
  } catch (e) {
    result = { found: false, error: "Invalid JSON in tool return." }
  }

  return (
    <div
      data-testid="read-tool-message"
      className={cn(
        "flex items-center gap-2 w-full px-4 py-1 bg-white backdrop-blur-sm border-b border-muted",
        isLast && "min-h-[calc(100dvh_-_300px)]",
      )}>
      <div className="flex flex-col text-sm ml-5 text-gray-500">
        {result.found ? (
          <div className="text-xs break-all">{result.file_path}</div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-400">
                Not found
              </span>
              {props.isLoading && props.isLast && (
                <TyceIcon className="size-4 fill-white bg-primary p-1 rounded-full animate-pulse" />
              )}
            </div>
            {result.error && <div className="text-[11px] text-gray-400 mt-0.5">{String(result.error)}</div>}
          </>
        )}
      </div>
    </div>
  )
}
