import { useAttachmentStore } from "@/stores/attachment-store"
import { HTTPError } from "ky"
import { toast } from "sonner"

import apiClient from "@/lib/ky"

export default function useAttachments() {
  const { initAttachments, setAttachments } = useAttachmentStore((state) => state)

  async function addAttachments(files: File[]) {
    initAttachments(files.map((file) => file.name))

    for (const file of files) {
      const formData = new FormData()
      formData.set("file", file)
      try {
        const response = await apiClient
          .post(`chat/upload`, { body: formData, timeout: 60000 })
          .json<{ file_name: string; original_url: string; processed_urls: string[] }>()
        setAttachments((old) =>
          old.map((oldFile) =>
            oldFile.name == response.file_name
              ? {
                  name: response.file_name,
                  original_url: response.original_url,
                  processed_urls: response.processed_urls,
                  status: "completed",
                }
              : oldFile,
          ),
        )
      } catch (error) {
        let errorMessage = "Failed to upload file"
        if (error instanceof HTTPError && error.response) {
          try {
            const data = await error.response.json()
            if (data.detail) errorMessage = data.detail
          } catch {}
        }
        toast.error(errorMessage)
        setAttachments((old) => old.filter((oldFile) => oldFile.name !== file.name))
      }
    }
  }

  return {
    addAttachments,
  }
}
