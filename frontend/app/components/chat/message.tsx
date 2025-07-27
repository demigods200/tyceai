import type {
  AssistantMessage,
  ChatMessage,
  ErrorMessage,
  ToolMessage as ToolMessageType,
  UserMessage,
} from "@/types/chat"
import { Portal } from "@radix-ui/react-tooltip"
import { IconArrowForward, IconQuote } from "@tabler/icons-react"
import { useNavigate } from "react-router"

import TyceIcon from "@/components/icons/tyce-icon"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import ChatMarkdown from "./chat-markdown"
import SourcePreview from "./source-preview"
import ToolMessage from "./tools"
import EditToolV2 from "./tools/edit-tool-v2"

type AssistantMessageProps = AssistantMessage & { toolResponseContent: string }
type ToolMessageProps = ToolMessageType & {
  name: string
  args: Record<string, unknown>
  isStreaming: boolean
  isLast: boolean
}

type Props<T extends ChatMessage["role"]> = T extends "assistant"
  ? AssistantMessageProps
  : T extends "user"
    ? UserMessage
    : T extends "tool"
      ? ToolMessageProps
      : T extends "error"
        ? ErrorMessage
        : never

export default function Message<T extends ChatMessage["role"]>(
  props: Props<T> & { messageType: "chat" | "edit"; isStreaming: boolean },
) {
  if (props.messageType === "edit") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const edits = props.content as any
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
  if (props.role === "error") {
    return <ErrorMessage {...props} />
  }
  throw new Error(`Unsupported message role`)
}

function AssistantMessage({ content, toolResponseContent, isLast, isStreaming }: AssistantMessageProps) {
  if (!content) {
    return null
  }

  return (
    <div
      data-testid="assistant-message"
      className={cn(
        "flex items-start gap-4 p-4 bg-white rounded-2xl border-2 border-white @container",
        toolResponseContent && "pt-0",
        isLast && "min-h-[calc(100dvh_-_320px)]",
      )}>
      <div className="flex flex-col gap-6 w-full items-start wrap-anywhere">
        <div>
          <ChatMarkdown>{content}</ChatMarkdown>
          {isStreaming && isLast && (
            <TyceIcon className="ml-1 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
          )}
        </div>
        {toolResponseContent && (!isLast || !isStreaming) && <SourcePreview>{toolResponseContent}</SourcePreview>}
      </div>
    </div>
  )
}

function UserMessage({
  content,
  inline_context,
  attachments: attachmentFiles,
  document,
  isLast,
  isStreaming,
}: UserMessage) {
  return (
    <div data-testid="user-message" data-type="user" className={cn(isLast && "min-h-[calc(100dvh_-_240px)]")}>
      <div className="flex flex-col p-4 bg-[#F6F6F8] ml-auto max-w-max rounded-2xl border-2 border-white">
        <ChatMarkdown>{content}</ChatMarkdown>
        {document && (
          <div className="flex items-center gap-2 flex-1 min-w-0 mt-2">
            <IconArrowForward className="size-4" />
            <span className="text-xs text-gray-700 truncate">{document.virtual_path.split("/").at(-1)}</span>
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

        {attachmentFiles && attachmentFiles.length > 0 && (
          <div className="w-full flex flex-wrap gap-2 pt-4">
            {attachmentFiles.map((file, index) => {
              const fileName = file.split("/").at(-1)!
              return (
                <div key={index} className="flex items-center justify-between w-[280px] rounded-lg">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <FileTypeIcon name={fileName} className="size-4" />
                    <span className="text-xs text-gray-700 truncate">{fileName}</span>
                  </div>
                </div>
              )
            })}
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
  const navigate = useNavigate()
  const isPaymentRequired = error_code === 402
  return (
    <div data-testid="error-message" className="flex flex-col gap-2 items-end my-2">
      {isPaymentRequired ? (
        <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 max-w-xs w-full ml-auto">
          <p className="text-sm text-red-700 text-center">
            You&apos;ve run out of credits. Please purchase more to continue.
          </p>
          <Button
            variant="outline"
            className="bg-transparent border-red-700 text-red-700 font-medium hover:bg-red-700 hover:text-white w-full"
            onClick={() => navigate("/profile")}>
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
