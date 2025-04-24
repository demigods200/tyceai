import { create } from "zustand"

// This store's purpose is to pass the current document's editor state variables to the Chat
// Note, we are only storing fields like `content` or `schema` as `editor` instance is very nested
export const useEditorStore = create((set) => ({
  filepath: null,
  JSONContent: null,
  flatContent: null,
  editOperations: [],
  nodeIds: [], // on page level

  setFilepath: (filepath) => set({ filepath }),
  setJSONContent: (content) => set({ JSONContent: content }),
  setFlatContent: (flatContent) => set({ flatContent }),
  setNodeIds: (ids) => set({ nodeIds: ids }),

  addEditOperation: (operation) =>
    set((state) => ({
      editOperations: [...state.editOperations, operation],
    })),
  clearEditOperations: () => set({ editOperations: [] }),

  clearState: () =>
    set({
      JSONContent: null,
      filepath: null,
      flatContent: null,
      editOperations: [],
      nodeIds: [],
    }),
}))
