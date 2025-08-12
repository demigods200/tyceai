import { useEffect, useRef, useState } from "react"
import type { ChatMessage } from "@/types/chat"
import { IconArrowDown } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import Message from "@/components/chat/message"
import PydanticMessage from "@/components/chat/pydantic-message"
import type { ModelMessage } from "@/components/chat/pydantic-message/types"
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
    queryFn: () => apiClient.get(`chat/${chatId}`).json<ModelMessage[]>(),
    enabled: Boolean(chatId),
    placeholderData: [],
  })

  useEffect(() => {
    if (!messages?.length) {
      return
    }
    if (initialScroll.current) {
      const lastElement = scrollRef.current?.lastElementChild
      lastElement?.scrollIntoView({
        block: "end",
        behavior: "instant",
      })
    }
    initialScroll.current = false
  }, [messages])

  // const lastEmptyMsg = messages?.findLastIndex((msg) => !msg.content)

  return (
    <ScrollArea
      className="flex-1"
      onScroll={(e) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
        if (clientHeight + scrollTop < scrollHeight - 500) {
          // 500 is threshold here
          setShowScrollToBottom(true)
        } else {
          setShowScrollToBottom(false)
        }
      }}>
      <div className="container max-w-4xl mx-auto p-4 [&>div]:scroll-my-4 relative" ref={scrollRef}>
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
          messages?.map((message, index) => {
            return (
              <PydanticMessage
                key={index}
                isLast={messages.length - 1 === index}
                isLoading={isStreaming}
                {...message}
              />
            )
            // let isLast = messages.length - 1 === index
            // if (lastEmptyMsg && lastEmptyMsg <= index && messages.length === index) {
            //   isLast = true
            // }
            // if (lastEmptyMsg === messages.length - 1 && lastEmptyMsg === index + 1) {
            //   isLast = true
            // }
            // const prevMsg = messages[index - 1]
            // let props: { name: string; args: Record<string, unknown> } | { toolResponseContent: string } | undefined =
            //   undefined
            // if (prevMsg) {
            //   if (prevMsg.role === "assistant" && prevMsg.tool_calls?.length) {
            //     props = {
            //       name: prevMsg.tool_calls.at(0)!.function.name,
            //       args: JSON.parse(prevMsg.tool_calls.at(0)!.function.arguments),
            //     }
            //   }
            //   if (prevMsg.role === "tool") {
            //     props = {
            //       toolResponseContent: prevMsg.content!,
            //     }
            //   }
            // }
            // let messageType: "chat" | "edit" = "chat"
            // let parsedContent = message.content
            //
            // if (message.role === "assistant") {
            //   try {
            //     if (typeof message.content === "object") {
            //       messageType = "edit"
            //     } else {
            //       const content = JSON.parse(message.content)
            //       if (typeof content === "object" && content.plan) {
            //         messageType = "edit"
            //         parsedContent = content
            //       }
            //     }
            //   } catch {}
            // }
            //
            // return (
            //   // @ts-expect-error why?
            //   <Message
            //     key={message.id}
            //     {...message}
            //     {...props}
            //     content={parsedContent}
            //     messageType={messageType}
            //     isLast={isLast}
            //     isStreaming={isStreaming}
            //   />
            // )
          })
        )}
      </div>
      <Button
        size="icon"
        variant="outline"
        tabIndex={showScrollToBottom ? 0 : -1}
        className={cn(
          "group rounded-full overflow-clip size-8 focus-visible:w-[calc(13ch_+_2rem)] focus-visible:px-2 hover:w-[calc(13ch_+_2rem)] hover:px-2 absolute bottom-4 transition-all left-1/2 -translate-x-1/2 gap-0 ease-in-out",
          !showScrollToBottom && "translate-y-[300%]",
        )}
        onClick={() => {
          scrollRef.current?.lastElementChild?.scrollIntoView({ block: "end" })
        }}>
        <IconArrowDown className="pointer-events-none" />
        <span className="w-0 opacity-0 pointer-events-none group-focus-visible:ml-2 group-focus-visible:w-[12ch] group-focus-visible:opacity-100 group-hover:ml-2 group-hover:w-[12ch] group-hover:opacity-100 transition-all ease-in-out">
          Scroll to Bottom
        </span>
      </Button>
    </ScrollArea>
  )
}
