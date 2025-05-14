"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ChatMessage } from "@/types/chat"
import { IconArrowDown } from "@tabler/icons-react"
import { isServer, useQuery } from "@tanstack/react-query"
import { jsonrepair } from "jsonrepair"

import Message from "@/components/chat/Message"
import TyceIcon from "@/components/shared/tyce-icon"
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
  const observer = useMemo(
    () =>
      !isServer &&
      new IntersectionObserver((entries) => {
        const item = entries.at(0)
        setShowScrollToBottom(!item.isIntersecting)
      }),
    [],
  )

  useEffect(() => {
    if (!messages.length) {
      return
    }
    const lastElement = scrollRef.current.lastElementChild
    observer.observe(lastElement)
    if (messages.at(-1).role !== "user" && !initialScroll.current) {
      return
    }
    lastElement.scrollIntoView({
      block: "start",
      behavior: initialScroll.current ? "instant" : "auto",
    })
    initialScroll.current = false
    return () => {
      observer.disconnect()
    }
  }, [messages, observer])

  return (
    <ScrollArea className="flex-1">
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
          messages.map((message, index) => {
            const prevMsg = messages[index - 1]
            let props: { name: string; args: Record<string, unknown> } | { toolResponseContent: string } = null
            if (prevMsg) {
              if (prevMsg.role === "assistant" && prevMsg.tool_calls?.length) {
                props = {
                  name: prevMsg.tool_calls.at(0).function.name,
                  args: JSON.parse(prevMsg.tool_calls.at(0).function.arguments),
                }
              }
              if (prevMsg.role === "tool") {
                props = {
                  toolResponseContent: prevMsg.content,
                }
              }
            }
            let messageType: "chat" | "edit" = "chat"

            try {
              // TODO: return the messageType or tool type from the /chat/send endpoint!
              // Sometimes assistant can generate the edit json (without selecting the generate)
              // In that case try to fix partial json and render it.
              const repaired = jsonrepair(message.content)
              const edits = JSON.parse(repaired)

              if (edits.plan) {
                message.content = repaired
                messageType = "edit"
              }
            } catch {}

            return (
              // @ts-expect-error why?
              <Message
                key={message.id}
                {...message}
                {...props}
                messageType={messageType}
                isLast={messages.length - 1 === index}
                isStreaming={isStreaming}
              />
            )
          })
        )}
      </div>
      <Button
        size="icon"
        variant="outline"
        className={cn(
          "group rounded-full overflow-clip size-8 hover:w-[calc(13ch_+_2rem)] hover:px-2 absolute bottom-4 transition-all left-1/2 -translate-x-1/2 gap-0 ease-in-out",
          !showScrollToBottom && "translate-y-[300%]",
        )}
        onClick={() => {
          scrollRef.current.lastElementChild.scrollIntoView({ block: "start" })
        }}>
        <IconArrowDown className="pointer-events-none" />
        <span className="w-0 opacity-0 pointer-events-none group-hover:ml-2 group-hover:w-[12ch] group-hover:opacity-100 transition-all ease-in-out">
          Scroll to Bottom
        </span>
      </Button>
      {isStreaming && (
        <TyceIcon className="absolute bottom-2 left-4 size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />
      )}
    </ScrollArea>
  )
}
