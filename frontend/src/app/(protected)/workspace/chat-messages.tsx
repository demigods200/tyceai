"use client"

import { useEffect, useRef } from "react"
import { ChatMessage } from "@/types/chat"
import { isServer, useQuery } from "@tanstack/react-query"
import { jsonrepair } from "jsonrepair"

import Message from "@/components/chat/Message"
import TyceIcon from "@/components/shared/tyce-icon"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"

export default function ChatMessages({ chatId, isStreaming }: { chatId: string; isStreaming: boolean }) {
  const scrollRef = useRef<React.ComponentRef<"div">>(null)
  const initialScroll = useRef(true)
  const {
    data: messages,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["chat", chatId],
    queryFn: () => apiClient.get(`chat/${chatId}`).json<ChatMessage[]>(),
    // do not fetch message from server when it's initial message from home page
    enabled: Boolean(chatId) && !isServer && !Boolean(sessionStorage.getItem("message")) && !isStreaming,
    placeholderData: [],
  })

  useEffect(() => {
    if (!messages.length) {
      return
    }
    const { scrollHeight, clientHeight, scrollTop } = scrollRef.current
    const shouldScroll = Math.abs(scrollHeight - clientHeight - scrollTop) <= 150 // threshold for when to scroll
    // TODO: add condition to stop auto scroll when user scrolls
    if (shouldScroll || initialScroll.current) {
      scrollRef.current.lastElementChild.scrollIntoView({
        block: "end",
        behavior: initialScroll.current ? "instant" : "auto",
      })
      initialScroll.current = false
    }
  }, [messages])

  return (
    <ScrollArea className="flex-1" ref={scrollRef}>
      <div className="container max-w-4xl mx-auto p-4 [&>div]:scroll-my-4">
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
              <Message key={message.id} {...message} {...props} messageType={messageType} isStreaming={isStreaming} />
            )
          })
        )}
        {isStreaming && <TyceIcon className="size-5 fill-white bg-primary p-1 rounded-full m-4 animate-pulse" />}
      </div>
    </ScrollArea>
  )
}
