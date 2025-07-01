import { Editor } from "@tiptap/core"
import { create } from "zustand"

type DocumentStatus = { status: "opening" | "loading" | "error" | "loaded"; message?: string }

// This store's purpose is to pass the current document's editor state variables to the Chat
// Note, we are only storing fields like `content` or `schema` as `editor` instance is very nested
export const useEditorStore = create<{
  editor: Editor
  JSONContent: object
  documentStatus?: DocumentStatus
  setDocumentStatus: (status: DocumentStatus) => void


  setEditor: (editor: Editor) => void
  setJSONContent: (content: object) => void
  clearState: () => void
}>((set) => ({
  JSONContent: null,
  htmlContent: null,
  editor: null,

  setEditor: (editor) => set({ editor }),
  setJSONContent: (content) => set({ JSONContent: content }),
  setDocumentStatus: (status) => set({ documentStatus: status }),
  clearState: () =>
    set({
      editor: null,
      JSONContent: null,
      documentStatus: undefined
    }),
}))
