import { useState } from "react"
import { useSendMessage } from "@/contexts/send-message-context"
import { useEditMessage } from "@/hooks/use-edit-message"
import { Portal } from "@radix-ui/react-tooltip"
import { IconArrowForward, IconEdit, IconQuote } from "@tabler/icons-react"
import { useLocation } from "react-router"
import { toast } from "sonner"

import FileTypeIcon from "@/components/icons/file-type-icon"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import ChatMarkdown from "../chat-markdown-old"
import type { CommonProps, MessageMeta, UserPromptPart } from "./types"

type Props = CommonProps & UserPromptPart & MessageMeta & { id: string }

export default function UserPrompt({ content, inline_context, document, attachments, id: message_id }: Props) {
  const [isEditing, setIsEditing] = useState(false)
  const [editedContent, setEditedContent] = useState(content)
  const [isHovered, setIsHovered] = useState(false)
  const editMessage = useEditMessage()
  const sendMessage = useSendMessage()
  const location = useLocation()

  const handleSave = async () => {
    const searchParams = new URLSearchParams(location.search)
    const chat_id = searchParams.get("chatId")
    if (!chat_id || !message_id) {
      console.error("Missing chat_id or message_id", { chat_id, message_id })
      toast("Failed to edit message")
      return
    }

    try {
      const response = await editMessage.mutateAsync({
        chatId: chat_id,
        messageId: message_id,
        content: editedContent,
      })
      setIsEditing(false)
      setIsHovered(false)

      sendMessage(
        chat_id,
        {
          id: crypto.randomUUID(),
          role: "user",
          content: editedContent,
          attachments: response.attachments,
          attachments_processed: response.attachments_processed,
          document_id: response.document_id,
          document: response.document,
          document_context: response.document_context,
          inline_context: response.inline_context,
          search_filters: response.search_filters,
        },
        response.mode || "manual",
        response.toolset_choices || [],
      )
    } catch (error) {
      console.error("Failed to save message:", error)
      toast("Failed to edit message")
    }
  }

  const handleCancel = () => {
    setEditedContent(content)
    setIsEditing(false)
    setIsHovered(false)
  }

  return (
    <div data-testid="user-message" data-type="user" className="@container">
      <div
        className={`relative flex flex-col p-4 my-4 bg-[#F6F6F8] rounded-2xl border-2 border-white group ${
          isEditing ? "w-full" : "ml-auto max-w-max"
        }`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}>
        {!isEditing && (
          <Button
            variant="ghost"
            size="sm"
            className={`absolute -top-2 -right-2 h-6 w-6 p-0 bg-white shadow-sm border transition-all duration-200 ease-in-out transform ${
              isHovered ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-1 pointer-events-none"
            }`}
            onClick={() => setIsEditing(true)}>
            <IconEdit className="h-3 w-3" />
          </Button>
        )}

        {isEditing ? (
          <div className="space-y-2 w-full">
            <Textarea
              value={editedContent}
              onChange={(e) => setEditedContent(e.target.value)}
              className="w-full border-0 min-h-[100px] bg-[#F6F6F8] resize-none focus:ring-0 focus:ring-offset-0 focus:outline-none focus:shadow-none transition-all rounded-md text-base leading-relaxed"
              style={{ boxShadow: "none" }}
              autoFocus
            />
            <div className="flex gap-1 justify-end mt-1">
              <Button
                variant="outline"
                size="sm"
                className="bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100 rounded-full px-3 py-1 h-7"
                onClick={handleCancel}>
                Cancel
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="bg-gray-700 border-gray-700 text-white hover:bg-gray-800 rounded-full px-3 py-1 h-7"
                onClick={handleSave}>
                Save
              </Button>
            </div>
          </div>
        ) : (
          <ChatMarkdown>{content}</ChatMarkdown>
        )}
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
    </div>
  )
}
