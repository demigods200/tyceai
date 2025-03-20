import { create } from "zustand"

// This store's purpose is to pass the current document's editor state to the Chat
export const useEditorStore = create((set) => ({
  editorContent: null,
  filepath: null,
  setEditorContent: (content) => set({ editorContent: content }),
  setFilepath: (filepath) => set({ filepath }),
  clearEditorContent: () => set({ editorContent: null, filepath: null }),
}))
