import type { UploadProgress } from "@/types/s3"
import { create } from "zustand"

type UploadStoreType = {
  uploadProgress: UploadProgress[]
  setUploadProgress: (
    uploadProgress: UploadProgress[] | ((uploadProgress: UploadProgress[]) => UploadProgress[]),
  ) => void
}

export const useUploadStore = create<UploadStoreType>((set) => ({
  uploadProgress: [],
  setUploadProgress(uploadProgress) {
    if (typeof uploadProgress === "function") {
      let uploadProgressFn = uploadProgress
      set((store) => ({ uploadProgress: uploadProgressFn(store.uploadProgress) }))
    } else {
      set({ uploadProgress })
    }
  },
}))
