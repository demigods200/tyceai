import { createContext, useContext, type ReactNode } from "react"
import type { useChat } from "@/hooks/use-chat"

type EditMessageFunction = ReturnType<typeof useChat>["editMessage"]

const EditMessageContext = createContext<EditMessageFunction | null>(null)

export function EditMessageProvider({
  children,
  editMessage,
}: {
  children: ReactNode
  editMessage: EditMessageFunction
}) {
  return <EditMessageContext.Provider value={editMessage}>{children}</EditMessageContext.Provider>
}

export function useEditMessage() {
  const editMessage = useContext(EditMessageContext)
  if (!editMessage) {
    throw new Error("useEditMessage must be used within a EditMessageProvider")
  }
  return editMessage
}
