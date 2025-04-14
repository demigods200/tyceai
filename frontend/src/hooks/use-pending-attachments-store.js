import { create } from "zustand"

const usePendingAttachmentsStore = create((set, get) => ({
  // This store is to pass attachments from SourcePreview to the compose message component

  pendingSources: [], // Array of { name: string, path: string }

  addPendingSource: (source) => {
    // Check if source path already exists to prevent duplicates
    if (!get().pendingSources.some((s) => s.path === source.path)) {
      set((state) => ({
        pendingSources: [...state.pendingSources, source],
      }))
    }
  },

  removePendingSource: (path) =>
    set((state) => ({
      pendingSources: state.pendingSources.filter((s) => s.path !== path),
    })),

  clearPendingSources: () => set({ pendingSources: [] }),
}))

export default usePendingAttachmentsStore
