import { create } from "zustand"

export type Attachment = {
  documentId?: string
  name: string
  virtual_path: string
  status?: "uploading" | "completed" | "error"
  original_url?: string | null
  processed_urls?: string[] | null
  isLongDocument?: boolean
}

export type AttachmentState = {
  attachments: Attachment[]
  addDocumentContext: boolean
}

export type AttachmentActions = {
  setAttachments: (attachments: Attachment[] | ((attachments: Attachment[]) => Attachment[])) => void
  addAttachment: (attachment: Attachment) => void
  initAttachments: (virtualPaths: string[]) => string[]
  setAddDocumentContext: (value: boolean) => void
}

export type AttachmentStore = AttachmentState & AttachmentActions

const defaultState: AttachmentState = {
  attachments: [],
  addDocumentContext: false,
}

export const useAttachmentStore = create<AttachmentStore>((set) => ({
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
}))
