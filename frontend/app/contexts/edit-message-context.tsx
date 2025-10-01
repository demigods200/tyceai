import { createContext, useContext, useState, type ReactNode } from "react"

import type { UserPromptProps } from "@/components/chat/pydantic-message/types"

const EditMessageContext = createContext<{
  editMessage: UserPromptProps | null
  setEditMessage: (props: UserPromptProps | null) => void
} | null>(null)

export function EditMessageProvider({ children }: { children: ReactNode }) {
  const [editMessage, setEditMessage] = useState<UserPromptProps | null>(null)
  return <EditMessageContext.Provider value={{ editMessage, setEditMessage }}>{children}</EditMessageContext.Provider>
}

export function useEditMessageState() {
  const context = useContext(EditMessageContext)
  if (!context) throw new Error("useEditMessageState must be used within EditMessageProvider")
  return context
}
