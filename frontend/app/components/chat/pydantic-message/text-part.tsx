import { cn } from "@/lib/utils"
import ChatMarkdown from "../chat-markdown-old"
import SearchTool from "./tool-return/search-tool"
import type { CommonProps, ModelMessage, TextPart } from "./types"

export default function TextPart({ content, parentMessage }: CommonProps & TextPart & { parentMessage: ModelMessage }) {
  if (!content) {
    return null
  }

  let ParentToolResult

  if (parentMessage?.kind === "request") {
    const toolReturnPart = parentMessage.parts.find((part) => part.part_kind === "tool-return")
    if (toolReturnPart?.tool_name === "search_tool") {
      ParentToolResult = <SearchTool {...toolReturnPart} />
    }
  }

  return (
    <div
      data-testid="assistant-message"
      className={cn("flex items-start gap-4 px-4 bg-white rounded-2xl border-2 border-white @container")}>
      <div className="flex flex-col gap-6 w-full items-start wrap-anywhere">
        <div>
          {ParentToolResult}
          <ChatMarkdown>{content}</ChatMarkdown>
        </div>
      </div>
    </div>
  )
}
