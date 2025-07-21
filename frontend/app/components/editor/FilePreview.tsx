import { useEffect } from "react"
import useRename from "@/hooks/use-rename"
import useTabs from "@/hooks/use-tabs"
import { getDocumentDownloadUrl, getDocumentMetadata } from "@/services/allServices"
import { useTabStore } from "@/stores/tab-store"
import { IconCircleX, IconLoader2 } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

export default function FilePreview({ documentId }: { documentId: string }) {
  const { tabs } = useTabStore()
  const { openTab } = useTabs()
  // initialize rename event listener for non-tc files
  useRename()

  const {
    data: metadata,
    isLoading: isLoadingMetadata,
    error: metadataError,
  } = useQuery({
    queryKey: ["document-metadata", documentId],
    queryFn: () => getDocumentMetadata(documentId),
    enabled: Boolean(documentId),
  })

  const fileName = metadata?.virtual_path.split("/").at(-1) || "Unknown file"

  const {
    data,
    error: previewError,
    isLoading: isLoadingPreview,
  } = useQuery({
    queryKey: ["preview", documentId],
    queryFn: () => getDocumentDownloadUrl(documentId),
    enabled: Boolean(documentId),
  })

  const ErrorComponent = (
    <div
      className="flex items-center justify-center outline-0 absolute inset-0 h-full bg-black/30 z-20"
      aria-describedby="">
      <div className="absolute inset-0" />
      <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
        <IconCircleX />
        Can&apos;t load {fileName}
      </p>
    </div>
  )

  useEffect(() => {
    if (tabs.length === 0 && metadata) {
      openTab(documentId, metadata.virtual_path, false)
    }
  }, [metadata])

  if (isLoadingMetadata || isLoadingPreview) {
    return (
      <div
        className="flex items-center justify-center outline-0 absolute inset-0 h-full bg-black/30 z-20"
        aria-describedby="">
        <div className="absolute inset-0" />
        <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
          <IconLoader2 className="animate-spin" />
          Opening {fileName}
        </p>
      </div>
    )
  }

  if (previewError) {
    return ErrorComponent
  }

  // Handle pdf
  if (fileName?.endsWith(".pdf")) {
    return (
      <iframe
        className="w-full min-h-[100%]"
        src={data?.url}
        title={`Preview: ${fileName}`}
        aria-label={`File preview of ${fileName}`}>
        {ErrorComponent}
      </iframe>
    )
  }

  // Handle doc, docx, xls, xlsx, ppt and pptx
  const officeViewer = "https://view.officeapps.live.com/op/embed.aspx?src="
  return (
    <div className="@container h-full">
      <iframe
        className="w-[100cqi] min-h-full"
        src={officeViewer + encodeURIComponent(data?.url ?? "")}
        title={`Preview: ${fileName}`}
        aria-label={`File preview of ${fileName}`}>
        {ErrorComponent}
      </iframe>
    </div>
  )
}
