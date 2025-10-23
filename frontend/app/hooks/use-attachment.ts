import { uploadToKnowledgeBase } from "@/services/allServices"
import { useAttachmentStore } from "@/stores/attachment-store"
import { toast } from "sonner"

export default function useAttachments() {
  const { initAttachments, setAttachments } = useAttachmentStore((state) => state)

  async function addAttachments(files: File[]) {
    initAttachments(files.map((file) => `attachments/${file.name}`))

    const uploadPromises = files.map(async (file) => {
      try {
        const document = await uploadToKnowledgeBase(file, `attachments/`, undefined, undefined, "attachment")
        setAttachments((old) =>
          old.map((oldFile) =>
            oldFile.name === file.name
              ? {
                  documentId: document.id,
                  name: file.name,
                  virtual_path: document.virtualPath,
                  status: "completed",
                }
              : oldFile,
          ),
        )
      } catch (error) {
        console.error(`Failed to upload ${file.name}:`, error)
        toast.error(`Failed to upload ${file.name}`)
        setAttachments((old) => old.filter((oldFile) => oldFile.name !== file.name))
      }
    })

    await Promise.all(uploadPromises)
  }

  return {
    addAttachments,
  }
}
