import type { S3File } from "@/types/s3"
import { create } from "zustand"

type FileStoreState = {
  selection: string[]
  draggedFiles: S3File[]
  sort: { [k: string]: "asc" | "desc" }
}

type FileStoreActions = {
  setSelection: (selection: string[] | ((selection: string[]) => string[])) => void
  setDraggedFiles: (draggedFiles: S3File[]) => void
  clearSelection: () => void
  setSort: (
    sort:
      | { [k: string]: "asc" | "desc" }
      | ((sort: { [k: string]: "asc" | "desc" }) => { [k: string]: "asc" | "desc" }),
  ) => void
}

export type FileStore = FileStoreState & FileStoreActions

export const useFileStore = create<FileStore>((set) => ({
  selection: [],
  draggedFiles: [],
  sort: { updateDate: "desc" },
  setSelection: (selection) => {
    if (typeof selection === "function") {
      set((store) => ({ selection: selection(store.selection) }))
    } else {
      set({ selection })
    }
  },
  setDraggedFiles: (draggedFiles) => set({ draggedFiles }),
  clearSelection: () => set({ selection: [], draggedFiles: [] }),
  setSort: (sort) => {
    if (typeof sort === "function") {
      set((store) => ({ sort: sort(store.sort) }))
    } else {
      set({ sort })
    }
  },
}))
