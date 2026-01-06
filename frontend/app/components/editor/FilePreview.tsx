import { useRef } from "react"
import { usePdfPageFlash } from "@/hooks/use-pdf-page-flash"
import useRename from "@/hooks/use-rename"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { PDFViewer, type PluginRegistry } from "@embedpdf/react-pdf-viewer"
import { IconCircleX } from "@tabler/icons-react"
import { useSearchParams } from "react-router"

export default function FilePreview() {
  const currentTab = useWorkspaceStore((store) => store.currentTab)
  const registryRef = useRef<PluginRegistry | null>(null)
  useRename()

  const [searchParams] = useSearchParams()
  const chunk = searchParams.get("chunk") ? parseInt(searchParams.get("chunk")!, 10) : null

  const { initializeFlash } = usePdfPageFlash(registryRef.current, chunk)

  const handlePdfReady = (registry: PluginRegistry) => {
    registryRef.current = registry
    initializeFlash(registry)
  }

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

  if (fileName?.endsWith(".pdf")) {
    return (
      <div className="relative h-full w-full">
        <PDFViewer
          key={url}
          config={{
            src: url,
            tabBar: "never",
            theme: { preference: "light" },
            export: {
              defaultFileName: fileName,
            },
            disabledCategories: [
              "annotation",
              "redaction",
              "spread",
              "scroll",
              "panel-comment",
              "document-open",
              "document-close",
            ],
          }}
          className="h-full w-full"
          onReady={handlePdfReady}
        />
      </div>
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
