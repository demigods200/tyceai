"use client"

import { useEffect, useRef, useState } from "react"
import { ChatMessage } from "@/types/chat"
import { IconArrowDown } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import Message from "@/components/chat/Message"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"

export default function ChatMessages({ chatId, isStreaming }: { chatId: string; isStreaming: boolean }) {
  const scrollRef = useRef<React.ComponentRef<"div">>(null)
  const initialScroll = useRef(true)
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)
  const {
    data: messages,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["chat", chatId],
    queryFn: () => apiClient.get(`chat/${chatId}`).json<ChatMessage[]>(),
    enabled: Boolean(chatId),
    placeholderData: [],
  })

  useEffect(() => {
    if (!messages.length) {
      return
    }
    if (initialScroll.current) {
      const lastElement = scrollRef.current.lastElementChild
      lastElement.scrollIntoView({
        block: "end",
        behavior: "instant",
      })
    }
    initialScroll.current = false
  }, [messages])

  const toolNames = Object.fromEntries(
    messages
      .filter((message) => message.role === "assistant")
      .flatMap((message) => message.tool_calls?.map((tool) => [tool.id, tool.function.name]) ?? []),
  )

  return (
    <ScrollArea
      className="flex-1"
      onScroll={(e) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
        // 500 is threshold here
        if (clientHeight + scrollTop < scrollHeight - 500) {
          setShowScrollToBottom(true)
        } else {
          setShowScrollToBottom(false)
        }
      }}>
      <div className="container max-w-4xl mx-auto p-4 [&>div]:scroll-my-4 relative" ref={scrollRef}>
        {isLoading ? (
          <div className="space-y-4">
            {new Array(5).fill(null).map((_, idx) => (
              <Skeleton key={idx} className={cn("rounded-2xl bg-neutral-200 w-2xs h-12", idx % 2 === 0 && "ml-auto")} />
            ))}
          </div>
        ) : isError ? (
          <div className="w-full p-4 rounded-2xl bg-red-300">There was some error loading your messages</div>
        ) : (
          messages
            .map((message) => {
              if (message.role !== "tool") {
                return message
              }
              return {
                ...message,
                name: toolNames[message.tool_call_id],
              }
            })
            .map((message, index) => (
              <Message key={message.id} {...message} isLast={messages.length - 1 === index} isStreaming={isStreaming} />
            ))
        )}
      </div>
      <Button
        size="icon"
        variant="outline"
        tabIndex={showScrollToBottom ? 0 : -1}
        className={cn(
          "group rounded-full overflow-clip size-8 focus-visible:w-[calc(13ch_+_2rem)] focus-visible:px-2 hover:w-[calc(13ch_+_2rem)] hover:px-2 absolute bottom-4 transition-all left-1/2 -translate-x-1/2 gap-0 ease-in-out",
          (!showScrollToBottom || messages.length === 0) && "translate-y-[300%]",
        )}
        onClick={() => {
          scrollRef.current.lastElementChild.scrollIntoView({ block: "end" })
        }}>
        <IconArrowDown className="pointer-events-none" />
        <span className="w-0 opacity-0 pointer-events-none group-focus-visible:ml-2 group-focus-visible:w-[12ch] group-focus-visible:opacity-100 group-hover:ml-2 group-hover:w-[12ch] group-hover:opacity-100 transition-all ease-in-out">
          Scroll to Bottom
        </span>
      </Button>
    </ScrollArea>
  )
}
