import { create } from "zustand"

export type Attachment = {
  name: string
  status: "uploading" | "completed" | "error"
  original_url: string | null
  processed_urls: string[] | null
}

export type AttachmentState = {
  attachments: Attachment[]
}

export type AttachmentActions = {
  setAttachments: (attachments: Attachment[] | ((attachments: Attachment[]) => Attachment[])) => void
  addAttachment: (attachment: Attachment) => void
  initAttachments: (filenames: string[]) => void
}

export type AttachmentStore = AttachmentState & AttachmentActions

const defaultState: AttachmentState = {
  attachments: [],
}

export const useAttachmentStore = create<AttachmentStore>((set) => ({
  ...defaultState,
  addAttachment(attachment) {
    set((store) => ({ attachments: store.attachments.concat([attachment]) }))
  },
  initAttachments: (filenames: string[]) => {
    const attachments = filenames.map((filename) => ({
      name: filename,
      status: "uploading" as const,
      original_url: null,
      processed_urls: null,
    }))

    set((store) => {
      const existing = store.attachments.map((attch) => attch.name)
      return {
        attachments: store.attachments.concat(attachments.filter((attch) => !existing.includes(attch.name))),
      }
    })
  },
  setAttachments: (attachments) => {
    if (typeof attachments === "function") {
      let attachmentFn = attachments
      return set((store) => ({ attachments: attachmentFn(store.attachments) }))
    }
    set(() => ({ attachments }))
  },
}))
