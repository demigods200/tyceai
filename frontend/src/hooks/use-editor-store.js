import { create } from "zustand"

// This store's purpose is to pass the current document's editor state variables to the Chat
// Note, we are only storing fields like `content` or `schema` as `editor` instance is very nested
export const useEditorStore = create((set) => ({
  filepath: null,
  JSONContent: null,
  flatContent: null,
  setFilepath: (filepath) => set({ filepath }),
  setJSONContent: (content) => set({ JSONContent: content }),
  setFlatContent: (flatContent) => set({ flatContent }),
  clearState: () => set({ JSONContent: null, filepath: null, flatContent: null }),
}))
