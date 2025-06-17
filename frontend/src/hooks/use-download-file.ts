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
    onSuccess(data, paths) {
      const url = URL.createObjectURL(data)
      const link = document.createElement("a")
      link.href = url
      if (paths.length > 1) {
        link.download = "download.zip"
      } else {
        link.download = paths.at(0)?.split("/").at(-1)
      }
      link.click()
    },
    onError(error, variables, context) {
      toast.error("Can't download file", { description: error.message })
    },
  })

  return {
    download,
    isDownloading,
    ...rest,
  }
}
