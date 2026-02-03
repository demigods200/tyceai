import { useEffect, useRef, useState } from "react"
import { type Attachment } from "@/stores/compose-store"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { IconArrowDown } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import PydanticMessage from "@/components/chat/pydantic-message"
import type { ModelMessage } from "@/components/chat/pydantic-message/types"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"

type MessageResponse = Omit<ModelMessage, "attachments"> & {
  attachments: string[]
}

export default function ChatMessages({ chatId, isStreaming }: { chatId: string; isStreaming: boolean }) {
  const scrollRef = useRef<React.ComponentRef<"div">>(null)
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)
  const {
    data: messages,
    isLoading,
    isSuccess,
    isError,
  } = useQuery<ModelMessage[], Error>({
    queryKey: ["chat", chatId],
    queryFn: async () => {
      // Need this mapping for backward compatibility with old attachments
      const messages = await apiClient.get(`chat/${chatId}`).json<MessageResponse[]>()
      return messages.map((message: MessageResponse) => ({
        ...message,
        attachments:
          message.attachments?.map((attachment: string): Attachment => {
            if (attachment.startsWith("attachments-original/")) {
              return {
                type: "file",
                name: attachment.split("/").at(-1)!,
                virtual_path: attachment,
              }
            }
            const parts = attachment.split("|")
            const documentId = parts[0]
            const virtualPath = parts[1]
            const type = (parts[2] ?? "file") as "file" | "folder"
            return {
              type,
              documentId,
              name: virtualPath.split("/").at(-1)!,
              virtual_path: virtualPath,
            }
          }) || [],
      })) as ModelMessage[]
    },
    enabled: Boolean(chatId),
    placeholderData: [],
  })
  const { setCurrentChatId } = useWorkspaceStore()
  useEffect(() => {
    setShowScrollToBottom(false)
    if (isSuccess) {
      scrollRef.current?.scrollBy({ top: scrollRef.current.scrollHeight })
      setCurrentChatId(chatId)
    }
  }, [chatId, isSuccess, setCurrentChatId])

  return (
    <ScrollArea
      ref={scrollRef}
      className="flex-1"
      viewportClassName="relative"
      onScroll={(e) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
        if (clientHeight + scrollTop < scrollHeight - 500) {
          // 500 is threshold here
          setShowScrollToBottom(true)
        } else {
          setShowScrollToBottom(false)
        }
      }}>
      <div className="container max-w-4xl mx-auto p-4 [&>div]:scroll-my-4 relative">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 })
              .fill(null)
              .map((_, idx) => (
                <Skeleton
                  key={idx}
                  className={cn("rounded-2xl bg-neutral-200 w-2xs h-12", idx % 2 === 0 && "ml-auto")}
                />
              ))}
          </div>
        ) : isError ? (
          <div className="w-full p-4 rounded-2xl bg-red-300">There was some error loading your messages</div>
        ) : (
          messages?.map((message, index, messages) => (
            <PydanticMessage
              key={message.id}
              isLast={messages.length - 1 === index}
              isLoading={isStreaming}
              {...{ ...message, parentMessage: messages[index - 1] }}
            />
          ))
        )}
        {showScrollToBottom && (
          <Button
            size="icon"
            variant="outline"
            tabIndex={0}
            className={cn(
              "sticky bottom-4 transition-all left-1/2 -translate-x-1/2 gap-0 ease animate-in fade-in slide-in-from-bottom delay-50 fill-mode-both",
              "group rounded-full overflow-clip size-8",
              "focus-visible:w-[calc(13ch_+_2rem)] focus-visible:px-2 hover:w-[calc(13ch_+_2rem)] hover:px-2",
            )}
            onClick={() => {
              scrollRef.current?.scrollBy({ top: scrollRef.current.scrollHeight, behavior: "smooth" })
            }}>
            <IconArrowDown className="pointer-events-none" />
            <span className="w-0 opacity-0 pointer-events-none group-focus-visible:ml-2 group-focus-visible:w-[12ch] group-focus-visible:opacity-100 group-hover:ml-2 group-hover:w-[12ch] group-hover:opacity-100 transition-all ease delay-50 fill-mode-both">
              Scroll to Bottom
            </span>
          </Button>
        )}
      </div>
    </ScrollArea>
  )
}
