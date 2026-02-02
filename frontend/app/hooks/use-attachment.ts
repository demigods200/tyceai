import { uploadDocument } from "@/services/allServices"
import { useComposeStore } from "@/stores/compose-store"
import { toast } from "sonner"

import { LARGE_PDF_SIZE_BYTES, LONG_PDF_PAGES, validatePdf } from "@/lib/fileUtils"

export default function useAttachments() {
  const { initAttachments, setAttachments } = useComposeStore((state) => state)

  async function addExternalAttachments(files: File[], attachmentIds?: string[]) {
    const validFiles: File[] = []
    const validIndices: number[] = []
    const oversizedPdfs: File[] = []
    const oversizedIndices: number[] = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const isOversized = await validatePdf(file)
        if (isOversized) {
          oversizedPdfs.push(file)
          oversizedIndices.push(i)
        } else {
          validFiles.push(file)
          validIndices.push(i)
        }
      } else {
        validFiles.push(file)
        validIndices.push(i)
      }
    }

    if (oversizedPdfs.length > 0) {
      const sizeMB = Math.round(LARGE_PDF_SIZE_BYTES / (1024 * 1024))
      const count = oversizedPdfs.length
      toast.error(
        `${count} document${count > 1 ? "s" : ""} skipped. Documents above ${sizeMB} MB or ${LONG_PDF_PAGES} pages cannot be attached. Upload to Documents instead.`,
      )

      // Remove placeholders for oversized PDFs (Google Drive flow)
      if (attachmentIds && oversizedIndices.length > 0) {
        const idsToRemove = oversizedIndices.map((i) => attachmentIds![i])
        setAttachments((old) => old.filter((a) => !idsToRemove.includes(a.documentId ?? "")))
      }
    }

    if (validFiles.length === 0) {
      return
    }

    if (!attachmentIds) {
      attachmentIds = initAttachments(validFiles.map((file) => `attachments/${file.name}`))
    } else {
      // Filter attachment IDs by valid indices
      attachmentIds = validIndices.map((i) => attachmentIds![i])
    }

    const uploadPromises = validFiles.map(async (file, index) => {
      const attachmentId = attachmentIds[index]
      try {
        const document = await uploadDocument(file, `attachments/`, undefined, undefined, "attachments")
        setAttachments((old) =>
          old.map((oldFile) =>
            oldFile.documentId === attachmentId
              ? {
                  type: "file" as const,
                  documentId: document.id,
                  name: file.name,
                  virtual_path: document.virtualPath,
                  status: "completed" as const,
                }
              : oldFile,
          ),
        )
      } catch (error) {
        console.error(`Failed to upload ${file.name}:`, error)
        toast.error(`Failed to upload ${file.name}`)
        setAttachments((old) => old.filter((oldFile) => oldFile.documentId !== attachmentId))
      }
    })

    await Promise.all(uploadPromises)
  }

  return {
    addExternalAttachments,
  }
}
