import type { AgentTool } from "@/types/chat"
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { DEFAULT_MODEL } from "@/lib/constants"

export type Attachment = {
  type: "file" | "folder"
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
  selectedModel: string
}

export type ComposeActions = {
  setAttachments: (attachments: Attachment[] | ((attachments: Attachment[]) => Attachment[])) => void
  addAttachment: (attachment: Attachment) => void
  initAttachments: (virtualPaths: string[]) => string[]
  setAddDocumentContext: (value: boolean) => void
  setMessage: (message: string | ((prev: string) => string)) => void
  setTools: (tools: AgentTool[] | ((tools: AgentTool[]) => AgentTool[])) => void
  setSelectedModel: (model: string) => void
  clearCompose: () => void
}

export type ComposeStore = ComposeState & ComposeActions

const defaultState: ComposeState = {
  attachments: [],
  addDocumentContext: false,
  message: "",
  tools: [],
  selectedModel: DEFAULT_MODEL,
}

export const useComposeStore = create<ComposeStore>()(
  persist(
    (set) => ({
      ...defaultState,
      addAttachment(attachment) {
        set((store) => {
          const isDuplicate =
            attachment.documentId && store.attachments.some((a) => a.documentId === attachment.documentId)
          if (isDuplicate) {
            return { attachments: store.attachments }
          }
          return { attachments: store.attachments.concat([attachment]) }
        })
      },
      initAttachments: (virtualPaths: string[]): string[] => {
        const tempIds = virtualPaths.map(() => `temp-${crypto.randomUUID()}`)
        const attachments = virtualPaths.map((virtualPath, index) => ({
          type: "file" as const,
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
        // Deduplicate by documentId (primary) or virtual_path (fallback for items without documentId)
        const deduplicateAttachments = (items: Attachment[]) =>
          items.filter((attachment, index, self) => {
            if (attachment.documentId) {
              return index === self.findIndex((a) => a.documentId === attachment.documentId)
            }
            return index === self.findIndex((a) => !a.documentId && a.virtual_path === attachment.virtual_path)
          })

        if (typeof attachments === "function") {
          return set((store) => {
            const newAttachments = attachments(store.attachments)
            return { attachments: deduplicateAttachments(newAttachments) }
          })
        }
        set(() => ({ attachments: deduplicateAttachments(attachments) }))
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
      setSelectedModel: (selectedModel) => set({ selectedModel }),
      clearCompose: () =>
        set({
          message: "",
          tools: [],
          attachments: [],
        }),
    }),
    {
      name: "tyce-compose",
      version: 2,
      migrate: (persistedState, version) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const state = persistedState as ComposeState & { searchPaths?: string[] }
        if (version === 0) {
          // Migration from v0 to v1: Remove "search" from tools since it's no longer user-selectable
          const oldTools = state.tools as unknown as string[]
          return {
            ...state,
            tools: (oldTools?.filter((t) => t !== "search") ?? []) as AgentTool[],
            searchPaths: [],
          }
        }
        if (version === 1) {
          // Migration from v1 to v2: Convert searchPaths to folder attachments
          const folderAttachments: Attachment[] = (state.searchPaths ?? []).map((path) => ({
            type: "folder" as const,
            documentId: `folder-${path}`,
            name: path.split("/").filter(Boolean).pop() ?? path,
            virtual_path: path,
            status: "completed" as const,
          }))
          // Add type: "file" to existing attachments that don't have a type
          const existingAttachments: Attachment[] = (state.attachments ?? []).map((a) => ({
            ...a,
            type: a.type ?? ("file" as const),
          }))
          return {
            ...state,
            attachments: [...existingAttachments, ...folderAttachments],
            searchPaths: undefined,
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
        selectedModel: state.selectedModel,
      }),
    },
  ),
)
