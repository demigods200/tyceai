import { useState } from "react"
import { useEditMessageState } from "@/contexts/edit-message-context"
import { Portal } from "@radix-ui/react-tooltip"
import { IconArrowForward, IconCopy, IconEdit, IconQuote, IconX } from "@tabler/icons-react"
import { toast } from "sonner"

import FileTypeIcon from "@/components/icons/file-type-icon"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import ChatMarkdown from "../chat-markdown-old"
import type { UserPromptProps } from "./types"

type Props = UserPromptProps

export default function UserPrompt(props: Props) {
  const { content, inline_context, document, attachments, id: message_id } = props
  const { editMessage, setEditMessage } = useEditMessageState()
  const [isHovered, setIsHovered] = useState(false)

  const handleCopyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(content)
      toast.success("Message copied to clipboard")
    } catch (error) {
      toast.error("Failed to copy message")
    }
  }

  return (
    <div
      data-testid="user-message"
      data-type="user"
      className="@container"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}>
      <div className="relative flex flex-col p-4 mt-4 bg-[#F6F6F8] ml-auto max-w-max rounded-2xl border-2 border-white">
        {editMessage?.id === message_id && (
          <Button
            variant="ghost"
            size="sm"
            className="absolute -top-2 -right-2 h-6 w-6 p-0 bg-white shadow-sm border transition-all duration-200 ease-in-out transform scale-85 translate-y-1"
            onClick={() => {
              setEditMessage(null)
              setIsHovered(false)
            }}>
            <IconX className="h-3 w-3" />
          </Button>
        )}
        <ChatMarkdown>{content}</ChatMarkdown>
        {document && (
          <div className="flex items-center gap-2 flex-1 min-w-0 mt-2">
            <IconArrowForward className="size-4" />
            <span className="max-w-[calc(100cqi_-_16px_-_16px_-_32px)] text-xs text-gray-700 overflow-ellipsis truncate">
              {document.virtual_path.split("/").at(-1)}
            </span>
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

        {attachments && attachments.length > 0 && (
          <div className="w-full flex flex-wrap gap-2 mt-2">
            {attachments.map((file, index) => {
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
      <div className="flex items-center justify-end gap-2 mt-0">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              data-testid="copy-message-button"
              className={`h-8 w-8 p-2 rounded-full transition-all duration-200 hover:bg-black/10 ${
                editMessage?.id !== message_id
                  ? isHovered
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-1"
                  : "opacity-0 pointer-events-none translate-y-1"
              }`}
              onClick={handleCopyToClipboard}>
              <IconCopy className="h-3 w-3" />
            </Button>
          </TooltipTrigger>
          <Portal>
            <TooltipContent side="bottom">Copy message</TooltipContent>
          </Portal>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              data-testid="edit-message-button"
              className={`h-8 w-8 p-2 rounded-full transition-all duration-200 hover:bg-black/10 ${
                editMessage?.id !== message_id
                  ? isHovered
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-1"
                  : "opacity-0 pointer-events-none translate-y-1"
              }`}
              onClick={() => setEditMessage(props)}>
              <IconEdit className="h-3 w-3" />
            </Button>
          </TooltipTrigger>
          <Portal>
            <TooltipContent side="bottom">Edit message</TooltipContent>
          </Portal>
        </Tooltip>
      </div>
    </div>
  )
}
