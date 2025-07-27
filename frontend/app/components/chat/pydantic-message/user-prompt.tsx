import TyceIcon from "@/components/icons/tyce-icon"
import ChatMarkdown from "../chat-markdown"
import type { CommonProps, UserPromptPart } from "./types"

export default function UserPrompt({ isLoading, isLast, content }: CommonProps & UserPromptPart) {
  return (
    <div data-testid="user-message" data-type="user">
      <div className="flex flex-col p-4 bg-[#F6F6F8] ml-auto max-w-max rounded-2xl border-2 border-white">
        <ChatMarkdown>{content}</ChatMarkdown>
      </div>
      {isLoading && isLast && (
        <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full m-4 ml-6 animate-pulse" />
      )}
    </div>
  )
}
