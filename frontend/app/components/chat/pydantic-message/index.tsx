import { memo } from "react"

import TyceIcon from "@/components/icons/tyce-icon"
// import { Shimmer } from "@/components/ui/shimmer"
import { cn } from "@/lib/utils"
import Markdown from "../chat-markdown"
import ErrorPart from "./error-part"
import TextPart from "./text-part"
import ThinkingPart from "./thinking"
import ToolCallPart from "./tool-call"
import ToolReturnPart from "./tool-return"
import type { CommonProps, ModelMessage, ToolCallPart as ToolCallPartType } from "./types"
// import RetryPrompt from "./retry-prompt";
import UserPrompt from "./user-prompt"

type Props = CommonProps & ModelMessage & { parentMessage?: ModelMessage; messageIndex?: number }

type LoadingStatus =
  | { type: "thinking" }
  | { type: "tyce-logo" }
  | { type: "reading-pdf" }
  | { type: "refining-search" }
  | { type: "searching"; folderName: string }
  | { type: "generating" }

function getLoadingStatus(
  props: ModelMessage,
  parentMessage: ModelMessage | undefined,
  isLoading: boolean,
  isLast: boolean,
  messageIndex?: number,
): LoadingStatus | null {
  if (!isLoading || !isLast) {
    return null
  }

  // Only show status for response messages
  if (props.kind !== "response") {
    return null
  }

  // First message: show "Thinking..."
  // First response message is at index 1 (index 0 is the first request)
  if (!parentMessage || messageIndex === 1) {
    return { type: "thinking" }
  }

  // Check for PDF attachment without tools
  // Attachments are on the parent request message, not the response
  const parentAttachments = parentMessage?.attachments || []
  const hasPdf = parentAttachments.some((att) => att.name?.endsWith(".pdf") || att.virtual_path?.endsWith(".pdf"))

  // Extract toolset_choice from parent message (request message)
  let toolsetChoice: string[] = []
  if (parentMessage.kind === "request") {
    const userPromptPart = parentMessage.parts?.find((part) => part.part_kind === "user-prompt")
    if (userPromptPart && userPromptPart.part_kind === "user-prompt") {
      toolsetChoice = userPromptPart.toolset_choice || []
    }
  }
  const hasNoTools = toolsetChoice.length === 0

  // Check for tool calls in current response
  const toolCalls = (props.parts?.filter((part) => part.part_kind === "tool-call") as ToolCallPartType[]) || []
  const hasSearchToolCall = toolCalls.some((part) => part.tool_name === "search_tool")
  const hasGenerateToolCall = toolCalls.some(
    (part) => part.tool_name === "edit_document_tool" || part.tool_name === "edit_tool",
  )

  // PDF attachment without tools
  if (hasPdf && hasNoTools && !hasSearchToolCall && !hasGenerateToolCall) {
    return { type: "reading-pdf" }
  }

  // Search: check if search is selected or search tool is called
  const hasSearchTool = (toolsetChoice as string[]).includes("search") || hasSearchToolCall

  if (hasSearchTool) {
    // If search tool is already called, show "Searching /<folder_name>..."
    if (hasSearchToolCall) {
      const searchToolCall = toolCalls.find((part) => part.tool_name === "search_tool")
      const searchPaths = searchToolCall?.args?.paths?.split("|%TYCE%|") ?? []
      const cleanedPaths = searchPaths.map((f: string) => f.trim().replace(/^documents\/?/, "")).filter(Boolean)

      const folderName = cleanedPaths.length > 0 ? cleanedPaths[0] : "Documents"
      return { type: "searching", folderName }
    }
    // If search is selected but not called yet, show "Refining Search Query..."
    return { type: "refining-search" }
  }

  // Generate: check if edit is selected or generate tool is called
  const hasGenerateTool = (toolsetChoice as string[]).includes("edit") || hasGenerateToolCall

  if (hasGenerateTool) {
    return { type: "generating" }
  }

  // Default: show Tyce logo
  return { type: "tyce-logo" }
}

function LoadingStatus({ status }: { status: LoadingStatus }) {
  switch (status.type) {
    case "thinking":
      return (
        <div className="flex items-center gap-2 my-4 mt-3.5 mx-5.5 text-sm text-gray-500">
          <span>Thinking...</span>
        </div>
      )
    case "tyce-logo":
      return <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full my-4 mt-3.5 mx-5.5 animate-pulse" />
    case "reading-pdf":
      return (
        <div className="flex items-center gap-2 my-4 mt-3.5 mx-5.5 text-sm text-gray-500">
          <span>Reading PDF...</span>
        </div>
      )
    case "refining-search":
      return (
        <div className="flex items-center gap-2 my-4 mt-3.5 mx-5.5 text-sm text-gray-500">
          <span>Refining Search Query...</span>
        </div>
      )
    case "searching":
      return (
        <div className="flex items-center gap-2 my-4 mt-3.5 mx-5.5 text-sm text-gray-500">
          <span>Searching /{status.folderName}...</span>
        </div>
      )
    case "generating":
      return (
        <div className="flex items-center gap-2 my-4 mt-3.5 mx-5.5 text-sm text-gray-500">
          <span>Generating...</span>
        </div>
      )
  }
}

function PydanticMessage({ isLast, isLoading, messageIndex, ...props }: Props) {
  const loadingStatusType = getLoadingStatus(props, props.parentMessage, isLoading, isLast, messageIndex)

  return (
    <div className={cn(isLast && "min-h-[calc(100dvh_-_220px)]")}>
      {props.kind === "request"
        ? props.parts?.map((part, idx) => {
            const isLastPart = idx === props.parts.length - 1
            const key = `${props.id}-${idx}`
            switch (part.part_kind) {
              case "system-prompt":
                return <Markdown key={key}>{part.content as string}</Markdown>
              case "user-prompt":
                return <UserPrompt key={key} {...part} {...props} isLast={isLast && isLastPart} isLoading={isLoading} />
              case "tool-return":
                return (
                  <ToolReturnPart
                    key={key}
                    {...part}
                    isLast={isLast && isLastPart}
                    isLoading={isLoading}
                    parentMessage={props}
                  />
                )
              case "error":
                return <ErrorPart key={key} {...part} />
              // case "retry-prompt":
              //   return <RetryPrompt key={idx} {...part} />;
            }
          })
        : props.parts?.map((part, idx) => {
            const isLastPart = idx === props.parts.length - 1
            const key = `${props.id}-${idx}`
            switch (part.part_kind) {
              case "text":
                return props.parentMessage ? (
                  <TextPart
                    key={key}
                    {...part}
                    isLast={isLast && isLastPart}
                    isLoading={isLoading}
                    parentMessage={props.parentMessage}
                  />
                ) : null
              case "tool-call":
                return (
                  <ToolCallPart
                    key={key}
                    {...part}
                    isLast={isLast && isLastPart}
                    isLoading={isLoading}
                    parentMessage={props.parentMessage}
                  />
                )
              case "thinking":
                return <ThinkingPart key={key} {...part} isLast={isLast && isLastPart} isLoading={isLoading} />
            }
          })}
      {loadingStatusType && <LoadingStatus status={loadingStatusType} />}
    </div>
  )
}

export default memo(PydanticMessage)
