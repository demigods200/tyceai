import { Editor } from "@tiptap/core"
import { create } from "zustand"

// This store's purpose is to pass the current document's editor state variables to the Chat
// Note, we are only storing fields like `content` or `schema` as `editor` instance is very nested
export const useEditorStore = create<{
  filepath: string
  editor: Editor
  JSONContent: object
  htmlContent: string
  nodeIds: string[]

  setEditor: (editor: Editor) => void
  setFilepath: (filepath: string) => void
  setJSONContent: (content: object) => void
  setHtmlContent: (htmlContent: string) => void
  setNodeIds: (ids: string[]) => void
}>((set) => ({
  filepath: null,
  JSONContent: null,
  htmlContent: null,
  nodeIds: [], // on page level
  editor: null,

  setEditor: (editor) => set({ editor }),
  setFilepath: (filepath) => set({ filepath }),
  setJSONContent: (content) => set({ JSONContent: content }),
  setHtmlContent: (htmlContent) => set({ htmlContent }),
  setNodeIds: (ids) => set({ nodeIds: ids }),

  clearState: () =>
    set({
      JSONContent: null,
      filepath: null,
      htmlContent: null,
      nodeIds: [],
    }),
}))
