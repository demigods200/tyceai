import type { S3File } from "@/types/s3"
import { create } from "zustand"

type FileStoreState = {
  selection: string[]
  draggedFiles: S3File[]
}

type FileStoreActions = {
  setSelection: (selection: string[] | ((selection: string[]) => string[])) => void
  setDraggedFiles: (draggedFiles: S3File[]) => void
  clearSelection: () => void
}

export type FileStore = FileStoreState & FileStoreActions

export const useFileStore = create<FileStore>((set) => ({
  selection: [],
  draggedFiles: [],
  setSelection: (selection) => {
    if (typeof selection === "function") {
      set((store) => ({ selection: selection(store.selection) }))
    } else {
      set({ selection })
    }
  },
  setDraggedFiles: (draggedFiles) => set({ draggedFiles }),
  clearSelection: () => set({ selection: [], draggedFiles: [] }),
}))
