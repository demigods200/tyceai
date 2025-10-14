import type { ChangeMeta } from "@/tiptap/extensions/AIChanges"
import { Editor } from "@tiptap/core"
import { create } from "zustand"

type DocumentStatus = { status: "loading" | "error" | "loaded"; message?: string }

// This store's purpose is to pass the current document's editor state variables to the Chat
// Note, we are only storing fields like `content` or `schema` as `editor` instance is very nested
export const useEditorStore = create<{
  editor: Editor | undefined
  JSONContent: object | undefined
  documentStatus?: DocumentStatus
  nodeHighlights: string[] | undefined
  aiEdits: ChangeMeta[]
  setDocumentStatus: (status: DocumentStatus | undefined) => void

  setEditor: (editor: Editor) => void
  setJSONContent: (content: object) => void
  setNodeHighlights: (highlights: string[]) => void
  addAiEdits: (aiEdit: ChangeMeta) => void
  clearState: () => void
}>((set) => ({
  editor: undefined,
  JSONContent: undefined,
  nodeHighlights: undefined,
  aiEdits: [],

  setEditor: (editor) => set({ editor }),
  setJSONContent: (content) => set({ JSONContent: content }),
  setNodeHighlights: (nodes) => set({ nodeHighlights: nodes }),
  setDocumentStatus: (status) => set({ documentStatus: status }),
  addAiEdits: (aiEdit) => set((store) => ({ aiEdits: store.aiEdits.concat([aiEdit]) })),
  clearState: () =>
    set({
      editor: undefined,
      JSONContent: undefined,
      nodeHighlights: undefined,
      documentStatus: undefined,
    }),
}))
