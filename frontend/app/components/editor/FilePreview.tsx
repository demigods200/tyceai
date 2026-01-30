import { usePdfPageFlash } from "@/hooks/use-pdf-page-flash"
import useRename from "@/hooks/use-rename"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { PDFViewer, type PluginRegistry } from "@embedpdf/react-pdf-viewer"
import { IconCircleX } from "@tabler/icons-react"

export default function FilePreview() {
  const currentTab = useWorkspaceStore((store) => store.currentTab)
  useRename()

  const { initializeFlash } = usePdfPageFlash()

  const handlePdfReady = (registry: PluginRegistry) => {
    initializeFlash(registry)

    // EmbedPDF disables links if you disable the annotation. This hides the UI for annotations
    const container = document.querySelector("embedpdf-container")
    const shadowRoot = container?.shadowRoot
    if (shadowRoot) {
      const style = document.createElement("style")
      style.textContent = `[data-epdf-i="mode-select-button"], [data-epdf-i="mode-tabs"] { display: none !important; }`
      shadowRoot.appendChild(style)
    }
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
      <div className="relative h-full w-full  [&_[data-epdf-cat=mode]]:!hidden">
        <PDFViewer
          key={url}
          config={{
            src: url,
            tabBar: "never",
            theme: { preference: "light" },
            disabledCategories: ["redaction", "spread", "scroll", "panel-comment", "document-open", "document-close"],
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
