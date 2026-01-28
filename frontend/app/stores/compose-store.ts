import type { AgentTool } from "@/types/chat"
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { DEFAULT_MODEL } from "@/lib/constants"

export type Attachment = {
  documentId?: string
  name: string
  virtual_path: string
  status?: "uploading" | "completed" | "error"
  original_url?: string | null
  processed_urls?: string[] | null
  isLongDocument?: boolean
}

export type ComposeState = {
  attachments: Attachment[]
  addDocumentContext: boolean
  message: string
  tools: AgentTool[]
  searchPaths: string[]
  selectedModel: string
}

export type ComposeActions = {
  setAttachments: (attachments: Attachment[] | ((attachments: Attachment[]) => Attachment[])) => void
  addAttachment: (attachment: Attachment) => void
  initAttachments: (virtualPaths: string[]) => string[]
  setAddDocumentContext: (value: boolean) => void
  setMessage: (message: string | ((prev: string) => string)) => void
  setTools: (tools: AgentTool[] | ((tools: AgentTool[]) => AgentTool[])) => void
  setSearchPaths: (paths: string[]) => void
  setSelectedModel: (model: string) => void
  clearCompose: () => void
}

export type ComposeStore = ComposeState & ComposeActions

const defaultState: ComposeState = {
  attachments: [],
  addDocumentContext: false,
  message: "",
  tools: [],
  searchPaths: [],
  selectedModel: DEFAULT_MODEL,
}

export const useComposeStore = create<ComposeStore>()(
  persist(
    (set) => ({
      ...defaultState,
      addAttachment(attachment) {
        set((store) => {
          if (attachment.documentId && store.attachments.some((a) => a.documentId === attachment.documentId)) {
            return { attachments: store.attachments }
          }
          return { attachments: store.attachments.concat([attachment]) }
        })
      },
      initAttachments: (virtualPaths: string[]): string[] => {
        const tempIds = virtualPaths.map(() => `temp-${crypto.randomUUID()}`)
        const attachments = virtualPaths.map((virtualPath, index) => ({
          documentId: tempIds[index],
          name: virtualPath.split("/").pop() || virtualPath,
          virtual_path: virtualPath,
          status: "uploading" as const,
        }))

        set((store) => {
          const existing = store.attachments.map((attch) => attch.name)
          return {
            attachments: store.attachments.concat(attachments.filter((attch) => !existing.includes(attch.name))),
          }
        })
        return tempIds
      },
      setAttachments: (attachments) => {
        if (typeof attachments === "function") {
          return set((store) => {
            const newAttachments = attachments(store.attachments)
            const uniqueAttachments = newAttachments.filter(
              (attachment, index, self) =>
                index === self.findIndex((a) => a.documentId && a.documentId === attachment.documentId),
            )
            return { attachments: uniqueAttachments }
          })
        }
        // Make sure there are no duplicate attachments
        const uniqueAttachments = attachments.filter(
          (attachment, index, self) =>
            index === self.findIndex((a) => a.documentId && a.documentId === attachment.documentId),
        )
        set(() => ({ attachments: uniqueAttachments }))
      },
      setAddDocumentContext: (value: boolean) => {
        set({ addDocumentContext: value })
      },
      setMessage: (message) => {
        if (typeof message === "function") {
          return set((state) => ({ message: message(state.message) }))
        }
        set({ message })
      },
      setTools: (tools) => {
        if (typeof tools === "function") {
          return set((state) => ({ tools: tools(state.tools) }))
        }
        set({ tools })
      },
      setSearchPaths: (searchPaths) => set({ searchPaths }),
      setSelectedModel: (selectedModel) => set({ selectedModel }),
      clearCompose: () =>
        set({
          message: "",
          tools: [],
          searchPaths: [],
          attachments: [],
        }),
    }),
    {
      name: "tyce-compose",
      version: 1, // remove "search" from tools since it's no longer available
      migrate: (persistedState, version) => {
        const state = persistedState as ComposeState
        if (version === 0) {
          // Migration from v0 to v1: Remove "search" from tools since it's no longer user-selectable
          const oldTools = state.tools as unknown as string[]
          return {
            ...state,
            tools: (oldTools?.filter((t) => t !== "search") ?? []) as AgentTool[],
            searchPaths: [],
          }
        }
        return state
      },
      partialize: (state) => ({
        // Only persist completed attachments (not uploading ones)
        attachments: state.attachments.filter((a) => a.status === "completed"),
        addDocumentContext: state.addDocumentContext,
        message: state.message,
        tools: state.tools,
        searchPaths: state.searchPaths,
        selectedModel: state.selectedModel,
      }),
    },
  ),
)
