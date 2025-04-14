"use client"

import { useEffect, useRef } from "react"
import { ChatMessage } from "@/types/chat"
import { useQuery } from "@tanstack/react-query"

import Message from "@/components/chat/Message"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"

export default function ChatMessages({ chatId }: { chatId: string }) {
  const scrollRef = useRef<React.ComponentRef<"div">>(null)
  const initialScroll = useRef(true)
  const {
    data: messages,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["chat", chatId],
    queryFn: async () => {
      // do not fetch message from server when it's initial message from home page
      if (sessionStorage.getItem("message")) {
        return []
      }
      return apiClient.get(`chat/${chatId}`).json<ChatMessage[]>()
    },
    enabled: Boolean(chatId),
    placeholderData: [],
  })

  useEffect(() => {
    if (!messages.length) {
      return
    }
    const { scrollHeight, clientHeight, scrollTop } = scrollRef.current
    const shouldScroll = Math.abs(scrollHeight - clientHeight - scrollTop) <= 100 // 100 is threshold here for when to scroll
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
      <div className="py-4 [&>div]:scroll-my-4">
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
            let props:
              | { name: string; args: Record<string, unknown> }
              | { toolResponse: boolean; toolResponseContent: string } = null
            if (prevMsg) {
              if (prevMsg.role === "assistant" && prevMsg.tool_calls?.length) {
                props = {
                  name: prevMsg.tool_calls.at(0).function.name,
                  args: JSON.parse(prevMsg.tool_calls.at(0).function.arguments),
                }
              }
              if (prevMsg.role === "tool") {
                console.log("prevMsg of role=tool: ", prevMsg)
                props = {
                  toolResponse: true,
                  toolResponseContent: prevMsg.content,
                }
              }
            }

            // @ts-ignore
            return <Message key={message.id} {...message} {...props} />
          })
        )}
      </div>
    </ScrollArea>
  )
}
