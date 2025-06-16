"use client"

import { useRouter } from "next/navigation"
import type {
  AssistantMessage,
  ChatEdit,
  ChatMessage,
  ErrorMessage,
  ToolMessage as ToolMessageType,
  UserMessage,
} from "@/types/chat"
import { Portal } from "@radix-ui/react-tooltip"
import { IconArrowForward, IconFile, IconQuote } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import TyceIcon from "../shared/tyce-icon"
import { Button } from "../ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import ChatMarkdown from "./ChatMarkdown"
import SourcePreview from "./SourcePreview"
import ToolCallMessage from "./tool-call"
import ToolMessage from "./tools"

type ToolMessageProps = ToolMessageType & {
  isStreaming: boolean
  isLast: boolean
}

type Props<T extends ChatMessage["role"]> = T extends "assistant"
  ? AssistantMessage
  : T extends "user"
    ? UserMessage
    : T extends "tool"
      ? ToolMessageProps
      : T extends "error"
        ? ErrorMessage
        : never

export default function Message<T extends ChatMessage["role"]>(props: Props<T> & { isStreaming: boolean }) {
  if (props.role === "user") {
    return <UserMessage {...props} />
  }
  if (props.role === "assistant") {
    return <AssistantMessage {...props} />
  }
  if (props.role === "tool") {
    return <ToolMessage {...props} />
  }
  if (props.role === "error") {
    return <ErrorMessage {...props} />
  }
  throw new Error(`Unsupported message role`)
}

function AssistantMessage({ content, tool_calls, isLast, isStreaming }: AssistantMessage) {
  return (
    <>
      {content && (
        <div
          className={cn(
            "flex items-start gap-4 p-4 bg-white rounded-2xl border-2 border-white @container",
            isLast && tool_calls?.length === 0 && "min-h-[calc(100dvh_-_320px)]",
          )}>
          <div className="flex flex-col gap-6 w-full items-start wrap-anywhere">
            <div>
              <ChatMarkdown>{content}</ChatMarkdown>
            </div>
          </div>
        </div>
      )}
      {tool_calls?.map((tool, idx) => (
        <ToolCallMessage
          key={tool.id ?? idx}
          name={tool.function.name}
          args={tool.function.arguments}
          isStreaming={isStreaming}
          isLast={isLast}
        />
      ))}
      {isStreaming && isLast && (
        <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
      )}
    </>
  )
}

function UserMessage({
  content,
  inline_context,
  attachments: attachmentFiles,
  document_name,
  isLast,
  isStreaming,
}: UserMessage) {
  return (
    <div data-type="user" className={cn(isLast && "min-h-[calc(100dvh_-_240px)]")}>
      <div className="flex flex-col p-4 bg-[#F6F6F8] ml-auto max-w-max rounded-2xl border-2 border-white">
        <div>{content}</div>
        {document_name && (
          <div className="flex items-center gap-2 flex-1 min-w-0 mt-2">
            <IconArrowForward className="size-4" />
            <span className="text-xs text-gray-700 truncate">{document_name.split("/").at(-1)}</span>
          </div>
        )}

        {inline_context && (
          <Tooltip>
            <TooltipTrigger>
              <div className="flex items-center gap-2 flex-1 min-w-0 mt-2">
                <IconQuote className="size-4" />
                <span className="text-xs text-gray-700 truncate">Quote</span>
              </div>
            </TooltipTrigger>
            <Portal>
              <TooltipContent className="max-w-xl">
                <div className="ProseMirror" dangerouslySetInnerHTML={{ __html: inline_context }} />
              </TooltipContent>
            </Portal>
          </Tooltip>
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
      {isStreaming && isLast && (
        <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full m-4 ml-6 animate-pulse" />
      )}
    </div>
  )
}

function ErrorMessage({ error_code, error_message }: ErrorMessage) {
  const router = useRouter()
  const isPaymentRequired = error_code === 402
  return (
    <div className="flex flex-col gap-2 items-end my-2">
      {isPaymentRequired ? (
        <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 max-w-xs w-full ml-auto">
          <p className="text-sm text-red-700 text-center">
            You&apos;ve run out of credits. Please purchase more to continue.
          </p>
          <Button
            variant="outline"
            className="bg-transparent border-red-700 text-red-700 font-medium hover:bg-red-700 hover:text-white w-full"
            onClick={() => router.push("/profile")}>
            Buy Credits
          </Button>
        </div>
      ) : error_message ? (
        <div className="w-full p-2 mt-1 rounded-2xl bg-red-100 border border-red-200 text-red-700 text-sm max-w-xs text-center ml-auto">
          {error_message}
        </div>
      ) : null}
    </div>
  )
}
