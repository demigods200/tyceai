import { memo } from "react"

import TyceIcon from "@/components/icons/tyce-icon"
import { Shimmer } from "@/components/ui/shimmer"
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

type Props = CommonProps & ModelMessage & { parentMessage?: ModelMessage }

type LoadingStatus =
  | { type: "tyce-logo" }
  | { type: "reading-pdf" }
  // | { type: "refining-search" }
  // | { type: "searching"; folderName: string }
  | { type: "generating" }

function getToolsetChoice(message: ModelMessage): string[] {
  if (message.kind !== "request") return []

  // First check user-prompt part
  const userPromptPart = message.parts?.find((part) => part.part_kind === "user-prompt")
  if (userPromptPart && userPromptPart.part_kind === "user-prompt" && userPromptPart.toolset_choice?.length) {
    return userPromptPart.toolset_choice
  }

  // Fallback: check if toolset_choice is stored directly on the message (for streaming messages)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const messageAny = message as any
  if (messageAny.toolset_choice?.length) {
    return messageAny.toolset_choice
  }

  return []
}

function getLoadingStatus(
  props: ModelMessage,
  parentMessage: ModelMessage | undefined,
  isLoading: boolean,
  isLast: boolean,
): LoadingStatus | null {
  if (!isLoading || !isLast) {
    return null
  }

  // Determine the source message for attachments and toolset_choice
  // - For request messages (user just sent a message, waiting for response to start): use the request itself
  // - For response messages: use the parent request message
  const sourceMessage = props.kind === "request" ? props : parentMessage

  if (!sourceMessage) {
    return { type: "tyce-logo" }
  }

  // Check for PDF attachment without tools
  const attachments = sourceMessage.attachments || []
  const hasPdf = attachments.some((att) => att.name?.endsWith(".pdf") || att.virtual_path?.endsWith(".pdf"))

  // Extract toolset_choice from the source request message
  const toolsetChoice = getToolsetChoice(sourceMessage)
  const hasNoTools = toolsetChoice.length === 0

  // Check for tool calls in current response (only applicable when props is a response)
  const toolCalls =
    props.kind === "response"
      ? (props.parts?.filter((part) => part.part_kind === "tool-call") as ToolCallPartType[]) || []
      : []
  const hasSearchToolCall = toolCalls.some((part) => part.tool_name === "search_tool")
  const hasGenerateToolCall = toolCalls.some(
    (part) => part.tool_name === "edit_document_tool" || part.tool_name === "edit_tool",
  )

  // PDF attachment without tools - only show before response starts (when current message is the request)
  if (props.kind === "request" && hasPdf && hasNoTools) {
    return { type: "reading-pdf" }
  }

  // Search: check if search is selected or search tool is called
  // TODO: Enable search status messages when ready
  // const hasSearchTool = toolsetChoice.includes("search") || hasSearchToolCall
  // if (hasSearchTool) {
  //   if (hasSearchToolCall) {
  //     const searchToolCall = toolCalls.find((part) => part.tool_name === "search_tool")
  //     const searchPaths = searchToolCall?.args?.paths?.split("|%TYCE%|") ?? []
  //     const cleanedPaths = searchPaths.map((f: string) => f.trim().replace(/^documents\/?/, "")).filter(Boolean)
  //     const folderName = cleanedPaths.length > 0 ? cleanedPaths[0] : "Documents"
  //     return { type: "searching", folderName }
  //   }
  //   return { type: "refining-search" }
  // }

  // Generate: check if edit is selected or generate tool is called
  const hasGenerateTool = toolsetChoice.includes("edit") || hasGenerateToolCall

  if (hasGenerateTool) {
    return { type: "generating" }
  }

  // Default: show Tyce logo
  return { type: "tyce-logo" }
}

function LoadingStatus({ status }: { status: LoadingStatus }) {
  switch (status.type) {
    case "tyce-logo":
      return <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full my-4 mt-3.5 mx-5.5 animate-pulse" />
    case "reading-pdf":
      return (
        <div className="flex items-center gap-2 my-4 mt-2.5 mx-5.5 text-sm">
          <Shimmer duration={3}>Reading PDF...</Shimmer>
        </div>
      )
    // case "refining-search":
    //   return (
    //     <div className="flex items-center gap-2 my-4 mt-2.5 mx-5.5 text-sm">
    //       <Shimmer className="text-gray-500" duration={3}>Refining Search Query...</Shimmer>
    //     </div>
    //   )
    // case "searching":
    //   return (
    //     <div className="flex items-center gap-2 my-4 mt-2.5 mx-5.5 text-sm">
    //       <Shimmer className="text-gray-500" duration={3}>Searching /{status.folderName}...</Shimmer>
    //     </div>
    //   )
    case "generating":
      return (
        <div className="flex items-center gap-2 my-4 mt-2.5 mx-5.5 text-sm">
          <Shimmer duration={3}>Generating...</Shimmer>
        </div>
      )
  }
}

function PydanticMessage({ isLast, isLoading, ...props }: Props) {
  const loadingStatusType = getLoadingStatus(props, props.parentMessage, isLoading, isLast)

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
      {loadingStatusType ? (
        <LoadingStatus status={loadingStatusType} />
      ) : (
        isLoading &&
        isLast && (
          <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full my-4 mt-3.5 mx-5.5 animate-pulse" />
        )
      )}
    </div>
  )
}

export default memo(PydanticMessage)
