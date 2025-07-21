import { create } from "zustand"

interface PendingSource {
  name: string
  id: string
}

interface PendingAttachmentsState {
  pendingSources: PendingSource[]
  addPendingSource: (source: PendingSource) => void
  removePendingSource: (id: string) => void
  clearPendingSources: () => void
}

const usePendingAttachmentsStore = create<PendingAttachmentsState>()((set, get) => ({
  // This store is to pass attachments from SourcePreview to the compose message component

  pendingSources: [],

  addPendingSource: (source) => {
    // Check if source id already exists using the state getter 'get()'
    if (!get().pendingSources.some((s) => s.id === source.id)) {
      set((state) => ({
        pendingSources: [...state.pendingSources, source],
      }))
    } else {
      console.warn(`Attempted to add duplicate pending source id: ${source.id}`)
    }
  },

  removePendingSource: (id) =>
    set((state) => ({
      pendingSources: state.pendingSources.filter((s) => s.id !== id),
    })),

  clearPendingSources: () => set({ pendingSources: [] }),
}))

export default usePendingAttachmentsStore
