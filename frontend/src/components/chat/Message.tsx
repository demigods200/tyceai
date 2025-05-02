"use client"

import type { AssistantMessage, ChatMessage, ToolMessage as ToolMessageType, UserMessage } from "@/types/chat"
import { IconArrowForward, IconFile } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import ChatMarkdown from "./ChatMarkdown"
import SourcePreview from "./SourcePreview"
import ToolMessage from "./tools"
import EditToolV2 from "./tools/edit-tool-v2"

type AssistantMessageProps = AssistantMessage & { toolResponseContent: string }
type ToolMessageProps = ToolMessageType & { name: string; args: Record<string, unknown> }

type Props<T extends ChatMessage["role"]> = T extends "assistant"
  ? AssistantMessageProps
  : T extends "user"
    ? UserMessage
    : ToolMessageProps

export default function Message<T extends ChatMessage["role"]>(
  props: Props<T> & { messageType: "chat" | "edit"; isStreaming: boolean },
) {
  if (props.messageType === "edit") {
    const edits = JSON.parse(props.content)
    return <EditToolV2 {...edits} {...props} />
  }
  if (props.role === "user") {
    return <UserMessage {...props} />
  }
  if (props.role === "assistant") {
    return <AssistantMessage {...props} />
  }
  if (props.role === "tool") {
    return <ToolMessage {...props} />
  }
  throw new Error(`Unsupported message role`)
}

function AssistantMessage({ content, toolResponseContent, isStreaming }: AssistantMessageProps) {
  if (!content) {
    return null
  }

  return (
    <div
      className={cn(
        "flex items-center gap-4 p-4 bg-white rounded-2xl border-2 border-white",
        toolResponseContent && "pt-0",
      )}>
      <div className="flex flex-col gap-6 w-full items-start">
        <ChatMarkdown>{content}</ChatMarkdown>
        {toolResponseContent && !isStreaming && <SourcePreview>{toolResponseContent}</SourcePreview>}
      </div>
    </div>
  )
}

function UserMessage({ content, attachments: attachmentFiles, edit_file }: UserMessage) {
  return (
    <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F6F6F8] max-w-max ml-auto border-2 border-white">
      <div className="flex flex-col">
        <div>{content}</div>
        {edit_file && (
          <div className="flex items-center gap-2 flex-1 min-w-0 mt-2">
            <IconArrowForward className="size-4" />
            <span className="text-xs text-gray-700 truncate">{edit_file.split("/").at(-1)}</span>
          </div>
        )}

        {attachmentFiles?.length > 0 && (
          <div className="w-full flex flex-wrap gap-2 pt-4">
            {attachmentFiles.map((file, index) => (
              <div key={index} className="flex items-center justify-between w-[280px] rounded-lg">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <IconFile className="size-4" />
                  <span className="text-xs text-gray-700 truncate">{file.split("/").at(-1)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
