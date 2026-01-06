import { useCallback, useEffect, useRef } from "react"
import useRename from "@/hooks/use-rename"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { PdfAnnotationBorderStyle, PdfAnnotationSubtype } from "@embedpdf/models"
import {
  PDFViewer,
  type AnnotationCapability,
  type PluginRegistry,
  type ScrollCapability,
} from "@embedpdf/react-pdf-viewer"
import { IconCircleX } from "@tabler/icons-react"
import { useSearchParams } from "react-router"

const FLASH_DURATION_MS = 1500
const FLASH_COLOR = "#FFDC64" // Yellow
const FLASH_OPACITY_START = 0.5

export default function FilePreview() {
  const currentTab = useWorkspaceStore((store) => store.currentTab)
  const flashPageTarget = useWorkspaceStore((store) => store.flashPage)
  const setFlashPage = useWorkspaceStore((store) => store.setFlashPage)
  const registryRef = useRef<PluginRegistry | null>(null)
  const annotationCapabilityRef = useRef<AnnotationCapability | null>(null)
  const flashAnimationRef = useRef<number | null>(null)
  const flashAnnotationRef = useRef<{ pageIndex: number; id: string } | null>(null)
  useRename()

  const [searchParams] = useSearchParams()
  const chunk = searchParams.get("chunk") ? parseInt(searchParams.get("chunk")!, 10) : null

  // Clear any existing flash annotation
  const clearFlash = useCallback(() => {
    if (flashAnimationRef.current) {
      cancelAnimationFrame(flashAnimationRef.current)
      flashAnimationRef.current = null
    }
    if (flashAnnotationRef.current && annotationCapabilityRef.current) {
      const { pageIndex, id } = flashAnnotationRef.current
      annotationCapabilityRef.current.deleteAnnotation(pageIndex, id)
      flashAnnotationRef.current = null
    }
  }, [])

  // Create a flash effect on the specified page with fade-out animation
  const flashPage = useCallback(
    (pageNumber: number) => {
      const annotationCapability = annotationCapabilityRef.current
      const scrollCapability = registryRef.current?.getPlugin("scroll")?.provides?.() as ScrollCapability | undefined

      if (!annotationCapability || !scrollCapability) return

      // Clear any existing flash first
      clearFlash()

      // Get page dimensions from scroll metrics
      const layout = scrollCapability.getLayout()
      // Find the page layout matching the target page number
      let pageLayout: { width: number; height: number } | undefined
      for (const item of layout.virtualItems) {
        const found = item.pageLayouts.find((pl) => pl.pageNumber === pageNumber)
        if (found) {
          pageLayout = found
          break
        }
      }
      if (!pageLayout) return

      const pageIndex = pageNumber - 1 // pageNumber is 1-indexed, pageIndex is 0-indexed
      const annotationId = `flash-${Date.now()}`

      // Create flash annotation covering the entire page (starts invisible)
      annotationCapability.createAnnotation(pageIndex, {
        type: PdfAnnotationSubtype.SQUARE,
        id: annotationId,
        pageIndex: pageIndex,
        rect: {
          origin: { x: 0, y: 0 },
          size: { width: pageLayout.width, height: pageLayout.height },
        },
        color: FLASH_COLOR,
        opacity: 0,
        strokeWidth: 0,
        strokeColor: "transparent",
        strokeStyle: PdfAnnotationBorderStyle.SOLID,
        flags: [],
      })

      flashAnnotationRef.current = { pageIndex, id: annotationId }

      // Animate opacity: fade in then fade out using requestAnimationFrame
      const startTime = performance.now()

      const animate = (currentTime: number) => {
        const elapsed = currentTime - startTime
        const progress = Math.min(elapsed / FLASH_DURATION_MS, 1)

        if (progress < 1 && flashAnnotationRef.current) {
          // Quick fade in (0-25%), slow fade out (25-100%)
          const currentOpacity =
            progress < 0.25
              ? FLASH_OPACITY_START * (progress / 0.25) // fade in
              : FLASH_OPACITY_START * (1 - (progress - 0.25) / 0.75) // fade out

          annotationCapability.updateAnnotation(pageIndex, annotationId, {
            opacity: currentOpacity,
          })

          flashAnimationRef.current = requestAnimationFrame(animate)
        } else {
          // Animation complete, remove annotation
          clearFlash()
        }
      }

      flashAnimationRef.current = requestAnimationFrame(animate)
    },
    [clearFlash],
  )

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearFlash()
    }
  }, [clearFlash])

  // Navigate and flash when flashPageTarget changes (triggered by citation clicks)
  useEffect(() => {
    if (flashPageTarget !== null && registryRef.current) {
      const scrollPlugin = registryRef.current.getPlugin("scroll")
      const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined
      if (scrollCapability?.scrollToPage) {
        scrollCapability.scrollToPage({
          pageNumber: flashPageTarget,
          behavior: "smooth",
        })
        // Flash after scroll animation completes (~500ms for smooth scroll)
        const scrollDelay = setTimeout(() => {
          flashPage(flashPageTarget)
          // Clear flash target so next click triggers again
          setFlashPage(null)
        }, 800)
        return () => clearTimeout(scrollDelay)
      }
    }
  }, [flashPageTarget, flashPage, setFlashPage])

  const handlePdfReady = (registry: PluginRegistry) => {
    registryRef.current = registry

    // Store annotation capability for flash effects
    const annotationPlugin = registry.getPlugin("annotation")
    annotationCapabilityRef.current = annotationPlugin?.provides?.() as AnnotationCapability | null

    const scrollPlugin = registry.getPlugin("scroll")
    const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined

    if (scrollCapability?.onLayoutReady) {
      scrollCapability.onLayoutReady(({ isInitial }) => {
        // Check both URL chunk and store flashPage for initial navigation
        const { flashPage: storeFlashPage, setFlashPage: storeSetFlashPage } = useWorkspaceStore.getState()
        const targetPage = storeFlashPage ?? chunk

        if (isInitial && targetPage !== null) {
          scrollCapability.scrollToPage({
            pageNumber: targetPage,
            behavior: "instant",
          })
          // Flash immediately for instant scroll
          flashPage(targetPage)
          // Clear store if it was set
          if (storeFlashPage !== null) {
            storeSetFlashPage(null)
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
          key={url}
          config={{
            src: url,
            tabBar: "never",
            theme: { preference: "light" },
            // annotation: {
            //   autoCommit: false, // Don't persist flash annotations to PDF
            // },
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
