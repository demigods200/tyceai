import { cn } from "@/lib/utils"
import ChatMarkdown from "../chat-markdown-old"
import type { CommonProps, TextPart as TextPartType } from "./types"

export default function TextPart({ content }: CommonProps & TextPartType) {
  if (!content) {
    return null
  }

  return (
    <div
      data-testid="assistant-message"
      className={cn("flex items-start gap-4 px-4 rounded-2xl border-2 border-white @container")}>
      <div className="flex flex-col gap-6 w-full items-start wrap-anywhere">
        <div>
          <ChatMarkdown>{content}</ChatMarkdown>
        </div>
      </div>
    </div>
  )
}
