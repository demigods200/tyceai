import { useEffect, useRef } from "react"
import useRename from "@/hooks/use-rename"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { PDFViewer, type PluginRegistry, type ScrollCapability } from "@embedpdf/react-pdf-viewer"
import { IconCircleX } from "@tabler/icons-react"

export default function FilePreview() {
  const currentTab = useWorkspaceStore((store) => store.currentTab)
  const targetChunk = useWorkspaceStore((store) => store.targetChunk)
  const setTargetChunk = useWorkspaceStore((store) => store.setTargetChunk)
  const registryRef = useRef<PluginRegistry | null>(null)
  const unsubscribeRef = useRef<(() => void) | null>(null)
  useRename()

  useEffect(() => {
    return () => {
      unsubscribeRef.current?.()
      registryRef.current = null
    }
  }, [])

  useEffect(() => {
    if (targetChunk !== null && registryRef.current) {
      const scrollPlugin = registryRef.current.getPlugin("scroll")
      const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined
      if (scrollCapability?.scrollToPage) {
        scrollCapability.scrollToPage({
          pageNumber: targetChunk + 1, // +1 because page numbers are 1-indexed
          behavior: "smooth",
        })
      }
      setTargetChunk(null)
    }
  }, [targetChunk, setTargetChunk])

  const handlePdfReady = (registry: PluginRegistry) => {
    unsubscribeRef.current?.()

    registryRef.current = registry

    const scrollPlugin = registry.getPlugin("scroll")
    const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined

    if (scrollCapability?.onLayoutReady) {
      unsubscribeRef.current = scrollCapability.onLayoutReady(({ isInitial }) => {
        if (isInitial) {
          const targetPage = useWorkspaceStore.getState().targetChunk
          if (targetPage !== null) {
            scrollCapability.scrollToPage({
              pageNumber: targetPage + 1, // +1 because page numbers are 1-indexed
              behavior: "smooth",
            })
            setTargetChunk(null)
          }
        }
      })
    }
  }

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

  if (fileName?.endsWith(".pdf")) {
    return (
      <div className="relative h-full w-full">
        <PDFViewer
          config={{
            src: url,
            tabBar: "never",
            theme: { preference: "light" },
            disabledCategories: ["annotation", "redaction"],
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
