import { IconWorldSearch } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { ToolCallMessageProps } from "."

export default function DuckDuckGoTool({ name, args, isLast, isStreaming }: ToolCallMessageProps) {
  const query = args.query as string

  return (
    <div
      className={cn(
        "flex items-start gap-4 w-full p-4 pb-0 bg-white backdrop-blur-sm",
        isLast && "min-h-[calc(100dvh_-_350px)]",
      )}>
      <div className="flex text-sm gap-2 items-center text-gray-600 pb-2">
        <IconWorldSearch className="size-5 mr-1" />
        Web Search for &quot;{query}&quot;
      </div>
    </div>
  )
}
