import { downloadFiles } from "@/services/allServices"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

export default function useDownloadFile() {
  const {
    mutate: download,
    isPending: isDownloading,
    ...rest
  } = useMutation({
    mutationFn: downloadFiles,
    onSuccess(data: { blob: Blob; filename: string }, documentIds: string[]) {
      const url = URL.createObjectURL(data.blob)
      const link = document.createElement("a")
      link.href = url
      link.download = data.filename
      link.click()
    },
    onError(error) {
      toast.error("Can't download file", { description: error.message })
    },
  })

  return {
    download,
    isDownloading,
    ...rest,
  }
}
