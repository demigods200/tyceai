import TyceIcon from "@/components/icons/tyce-icon"
import { cn } from "@/lib/utils"
import ChatMarkdown from "../chat-markdown"
import type { CommonProps, TextPart } from "./types"

export default function TextPart({ isLoading, isLast, content }: CommonProps & TextPart) {
  if (!content) {
    return null
  }

  return (
    <div
      data-testid="assistant-message"
      className={cn(
        "flex items-start gap-4 px-4 bg-white rounded-2xl border-2 border-white @container",
        isLast && "min-h-[calc(100dvh_-_320px)]",
      )}>
      <div className="flex flex-col gap-6 w-full items-start wrap-anywhere">
        <div>
          <ChatMarkdown>{content}</ChatMarkdown>
          {isLoading && isLast && (
            <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
          )}
        </div>
      </div>
    </div>
  )
}
