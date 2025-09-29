import { createContext, useContext, type ReactNode } from "react"
import type { useChat } from "@/hooks/use-chat"

type SendMessageFunction = ReturnType<typeof useChat>["sendMessage"]

const SendMessageContext = createContext<SendMessageFunction | null>(null)

export function SendMessageProvider({
  children,
  sendMessage,
}: {
  children: ReactNode
  sendMessage: SendMessageFunction
}) {
  return <SendMessageContext.Provider value={sendMessage}>{children}</SendMessageContext.Provider>
}

export function useSendMessage() {
  const sendMessage = useContext(SendMessageContext)
  if (!sendMessage) {
    throw new Error("useSendMessage must be used within a SendMessageProvider")
  }
  return sendMessage
}
