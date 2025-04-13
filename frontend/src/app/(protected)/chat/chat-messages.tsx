"use client"

import { ChatMessage } from "@/types/chat"
import { useQuery } from "@tanstack/react-query"

import Message from "@/components/chat/Message"
import { ScrollArea } from "@/components/ui/scroll-area"
import apiClient from "@/lib/ky"

export default function ChatMessages({ chatId }: { chatId: string }) {
  const { data: messages } = useQuery({
    queryKey: ["chat", chatId],
    async queryFn() {
      return apiClient.get(`chat/${chatId}`).json<ChatMessage[]>()
    },
    enabled: Boolean(chatId),
    placeholderData: [],
  })

  return (
    <ScrollArea className="flex-1">
      <div className="py-4">
        {messages.map((message, index) => {
          const prevMsg = messages[index - 1]
          let props: { name: string; args: Record<string, unknown> } | { toolResponse: boolean } = null
          if (prevMsg) {
            if (prevMsg.role === "assistant" && prevMsg.tool_calls?.length) {
              props = {
                name: prevMsg.tool_calls.at(0).function.name,
                args: JSON.parse(prevMsg.tool_calls.at(0).function.arguments),
              }
            }
            if (prevMsg.role === "tool") {
              props = {
                toolResponse: true,
              }
            }
          }

          // @ts-ignore
          return <Message key={message.id || `message-${index}`} {...message} {...props} />
        })}
      </div>
    </ScrollArea>
  )
}
