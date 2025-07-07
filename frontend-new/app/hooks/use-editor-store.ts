import { Editor } from "@tiptap/core"
import { create } from "zustand"

type DocumentStatus = { status: "opening" | "loading" | "error" | "loaded"; message?: string }

// This store's purpose is to pass the current document's editor state variables to the Chat
// Note, we are only storing fields like `content` or `schema` as `editor` instance is very nested
export const useEditorStore = create<{
  editor: Editor | undefined
  JSONContent: object | undefined
  documentStatus?: DocumentStatus
  setDocumentStatus: (status: DocumentStatus | undefined) => void

  setEditor: (editor: Editor) => void
  setJSONContent: (content: object) => void
  clearState: () => void
}>((set) => ({
  JSONContent: undefined,
  htmlContent: null,
  editor: undefined,

  setEditor: (editor) => set({ editor }),
  setJSONContent: (content) => set({ JSONContent: content }),
  setDocumentStatus: (status) => set({ documentStatus: status }),
  clearState: () =>
    set({
      editor: undefined,
      JSONContent: undefined,
      documentStatus: undefined,
    }),
}))
