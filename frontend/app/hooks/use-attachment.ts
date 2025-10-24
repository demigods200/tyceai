import { uploadDocument } from "@/services/allServices"
import { useAttachmentStore } from "@/stores/attachment-store"
import { toast } from "sonner"

export default function useAttachments() {
  const { initAttachments, setAttachments } = useAttachmentStore((state) => state)

  async function addAttachments(files: File[], attachmentIds?: string[]) {
    if (!attachmentIds) {
      attachmentIds = initAttachments(files.map((file) => `attachments/${file.name}`))
    }

    const uploadPromises = files.map(async (file, index) => {
      const attachmentId = attachmentIds[index]
      try {
        const document = await uploadDocument(file, `attachments/`, undefined, undefined, "attachments")
        setAttachments((old) =>
          old.map((oldFile) =>
            oldFile.documentId === attachmentId
              ? {
                  documentId: document.id,
                  name: file.name,
                  virtual_path: document.virtualPath,
                  status: "completed" as const,
                }
              : oldFile,
          ),
        )
        console.log("added attachment", document)
      } catch (error) {
        console.error(`Failed to upload ${file.name}:`, error)
        toast.error(`Failed to upload ${file.name}`)
        setAttachments((old) => old.filter((oldFile) => oldFile.documentId !== attachmentId))
      }
    })

    await Promise.all(uploadPromises)
  }

  return {
    addAttachments,
  }
}
