import { create } from "zustand"

interface PendingSource {
  name: string;
  path: string;
}

interface PendingAttachmentsState {
  pendingSources: PendingSource[];
  addPendingSource: (source: PendingSource) => void;
  removePendingSource: (path: string) => void;
  clearPendingSources: () => void;
}

const usePendingAttachmentsStore = create<PendingAttachmentsState>()((set, get) => ({
  // This store is to pass attachments from SourcePreview to the compose message component

  pendingSources: [],

  addPendingSource: (source) => {
    // Check if source path already exists using the state getter 'get()'
    if (!get().pendingSources.some((s) => s.path === source.path)) {
      set((state) => ({
        pendingSources: [...state.pendingSources, source],
      }))
    } else {
        console.warn(`Attempted to add duplicate pending source path: ${source.path}`)
    }
  },

  removePendingSource: (path) =>
    set((state) => ({
      pendingSources: state.pendingSources.filter((s) => s.path !== path),
    })),

  clearPendingSources: () => set({ pendingSources: [] }),
}))

export default usePendingAttachmentsStore
