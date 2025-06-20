import { Editor } from "@tiptap/core"
import { create } from "zustand"

// This store's purpose is to pass the current document's editor state variables to the Chat
// Note, we are only storing fields like `content` or `schema` as `editor` instance is very nested
export const useEditorStore = create<{
  editor: Editor
  JSONContent: object

  setEditor: (editor: Editor) => void
  setJSONContent: (content: object) => void
  clearState: () => void
}>((set) => ({
  JSONContent: null,
  htmlContent: null,
  editor: null,

  setEditor: (editor) => set({ editor }),
  setJSONContent: (content) => set({ JSONContent: content }),
  clearState: () =>
    set({
      editor: null,
      JSONContent: null,
    }),
}))
