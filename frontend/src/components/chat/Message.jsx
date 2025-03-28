import Image from "next/image"

import { cn } from "@/lib/utils"
import ChatMarkdown from "./ChatMarkdown"
import ToolMessage from "./tools"

/**
 * @param {import("@/types/chat").ChatMessage} param0
 */
export default function Message({ role, ...props }) {
  if (role === "user") {
    return <UserMessage {...props} />
  }
  if (role === "assistant") {
    return <AssistantMessage {...props} />
  }
  if (role === "tool") {
    return <ToolMessage {...props} />
  }
  throw new Error(`Unsupported message role: ${role}`)
}

function AssistantMessage({ content, toolResponse }) {
  if (!content) {
    return null
  }

  return (
    <div
      className={cn(
        "flex items-start gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur",
        toolResponse && "!mt-0 rounded-t-none",
      )}>
      <Image
        src="/tyce-logo.svg"
        alt="Assistant avatar"
        width={28}
        height={28}
        className="rounded-full flex-shrink-0"
      />
      <div>
        <ChatMarkdown>{content}</ChatMarkdown>
      </div>
    </div>
  )
}

function UserMessage({ content, attachments: attachmentFiles }) {
  return (
    <div className="flex items-start gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/profile-photo.jpeg"
        alt="User avatar"
        width={32}
        height={32}
        className="rounded-full flex-shrink-0"
      />
      <div className="flex flex-col">
        <div>{content}</div>
        {attachmentFiles.length > 0 && (
          <div className="w-full flex flex-wrap gap-2 pt-4">
            {attachmentFiles.map((file, index) => (
              <div key={index} className="flex items-center justify-between w-[280px] bg-gray-100 rounded-lg p-3">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Image src="/attached-file.svg" alt="Document" width={24} height={24} />
                  <span className="text-sm text-gray-700 truncate">{file.split("/").at(-1)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
