import useRename from "@/hooks/use-rename"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { IconCircleX } from "@tabler/icons-react"

export default function FilePreview() {
  const currentTab = useWorkspaceStore((store) => store.currentTab)
  useRename()

  // Get file name from tab path (should already be loaded by now)
  const fileName = currentTab?.metadata?.virtualPath.split("/").at(-1) || "Loading..."
  const url = currentTab?.metadata?.url

  const ErrorComponent = (
    <div className="flex items-center justify-center outline-0 absolute inset-0 h-full bg-black/30 z-20">
      <div className="absolute inset-0" />
      <p className="flex gap-2 p-4 justify-center items-centers ring-0 bg-white max-w-max rounded-lg">
        <IconCircleX />
        Can&apos;t load {fileName}
      </p>
    </div>
  )

  // Handle pdf
  if (fileName?.endsWith(".pdf")) {
    return (
      <iframe
        className="w-full min-h-[100%]"
        src={url}
        title={`Preview: ${fileName}`}
        aria-label={`File preview of ${fileName}`}
        allow="fullscreen">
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
        src={officeViewer + encodeURIComponent(url ?? "")}
        title={`Preview: ${fileName}`}
        aria-label={`File preview of ${fileName}`}
        allow="fullscreen">
        {ErrorComponent}
      </iframe>
    </div>
  )
}
