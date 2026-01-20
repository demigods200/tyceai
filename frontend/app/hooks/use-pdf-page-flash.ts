import { useCallback, useEffect, useRef } from "react"
import { PdfAnnotationBorderStyle, PdfAnnotationSubtype } from "@embedpdf/models"
import type { AnnotationCapability, PluginRegistry, ScrollCapability } from "@embedpdf/react-pdf-viewer"

const FLASH_DURATION_MS = 750
const FLASH_COLOR = "#64B5F6" // Blue
const FLASH_OPACITY_PEAK = 0.5

export function usePdfPageFlash() {
  const annotationCapabilityRef = useRef<AnnotationCapability | null>(null)
  const scrollCapabilityRef = useRef<ScrollCapability | null>(null)
  const flashAnimationRef = useRef<number | null>(null)
  const flashAnnotationRef = useRef<{ pageIndex: number; id: string } | null>(null)
  const pageChangeUnsubscribeRef = useRef<(() => void) | null>(null)
  const layoutReadyUnsubscribeRef = useRef<(() => void) | null>(null)

  // Read chunk fresh from URL to avoid stale closures
  const getChunkFromUrl = () => {
    const params = new URLSearchParams(window.location.search)
    const chunk = params.get("chunk")
    return chunk ? parseInt(chunk, 10) : null
  }

  // Use native history API to avoid React Router state conflicts
  const clearChunkParam = () => {
    const url = new URL(window.location.href)
    url.searchParams.delete("chunk")
    window.history.replaceState(null, "", url.toString())
  }

  const clearFlash = () => {
    if (flashAnimationRef.current) {
      cancelAnimationFrame(flashAnimationRef.current)
      flashAnimationRef.current = null
    }
    if (flashAnnotationRef.current && annotationCapabilityRef.current) {
      const { pageIndex, id } = flashAnnotationRef.current
      annotationCapabilityRef.current.deleteAnnotation(pageIndex, id)
      flashAnnotationRef.current = null
    }
  }

  const flashPage = (pageNumber: number, scrollCapability: ScrollCapability) => {
    const annotationCapability = annotationCapabilityRef.current
    if (!annotationCapability) return

    clearFlash()

    const layout = scrollCapability.getLayout()
    let pageLayout: { width: number; height: number } | undefined
    for (const item of layout.virtualItems) {
      const found = item.pageLayouts.find((pl) => pl.pageNumber === pageNumber)
      if (found) {
        pageLayout = found
        break
      }
    }
    if (!pageLayout) return

    const pageIndex = pageNumber - 1
    const annotationId = `flash-${Date.now()}`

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

    const startTime = performance.now()

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / FLASH_DURATION_MS, 1)

      if (progress < 1 && flashAnnotationRef.current) {
        const currentOpacity =
          progress < 0.25 ? FLASH_OPACITY_PEAK * (progress / 0.25) : FLASH_OPACITY_PEAK * (1 - (progress - 0.25) / 0.75)

        annotationCapability.updateAnnotation(pageIndex, annotationId, {
          opacity: currentOpacity,
        })

        flashAnimationRef.current = requestAnimationFrame(animate)
      } else {
        clearFlash()
      }
    }

    flashAnimationRef.current = requestAnimationFrame(animate)
  }

  useEffect(() => {
    return () => {
      clearFlash()
      layoutReadyUnsubscribeRef.current?.()
    }
  }, [])

  // Handle same-PDF navigation (after initial load)
  useEffect(() => {
    const chunk = getChunkFromUrl()
    const scrollCapability = scrollCapabilityRef.current
    if (!chunk || !scrollCapability) return

    // Clean up any previous subscriptions
    pageChangeUnsubscribeRef.current?.()
    pageChangeUnsubscribeRef.current = null

    // If target page is already visible, flash immediately
    const visiblePages = scrollCapability.getMetrics().visiblePages
    scrollCapability.scrollToPage({ pageNumber: chunk, behavior: "smooth", alignY: 0 })
    if (visiblePages.includes(chunk)) {
      flashPage(chunk, scrollCapability)
      clearChunkParam()
      return
    }

    // Race: flash on whichever comes first - page becoming current OR scroll completing
    let hasFlashed = false
    let unsubPageChange: (() => void) | undefined
    let unsubScrollState: (() => void) | undefined

    const cleanup = () => {
      unsubPageChange?.()
      unsubScrollState?.()
      pageChangeUnsubscribeRef.current = null
    }

    const triggerFlash = () => {
      if (hasFlashed) return
      hasFlashed = true
      cleanup()
      flashPage(chunk, scrollCapability)
      clearChunkParam()
    }

    unsubPageChange = scrollCapability.onPageChange?.(({ pageNumber }) => {
      if (pageNumber === chunk) triggerFlash()
    })
    unsubScrollState = scrollCapability.onScroll?.(({ metrics }) => {
      if (metrics.visiblePages.includes(chunk)) triggerFlash()
    })

    pageChangeUnsubscribeRef.current = cleanup

    return cleanup
  })

  // Called from handlePdfReady to set up annotation capability and initial navigation
  const initializeFlash = useCallback((pluginRegistry: PluginRegistry) => {
    // Cleanup previous document's subscriptions
    pageChangeUnsubscribeRef.current?.()
    pageChangeUnsubscribeRef.current = null
    layoutReadyUnsubscribeRef.current?.()
    layoutReadyUnsubscribeRef.current = null

    const annotationPlugin = pluginRegistry.getPlugin("annotation")
    annotationCapabilityRef.current = annotationPlugin?.provides?.() as AnnotationCapability | null

    const scrollPlugin = pluginRegistry.getPlugin("scroll")
    const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined
    scrollCapabilityRef.current = scrollCapability ?? null

    if (scrollCapability?.onLayoutReady) {
      layoutReadyUnsubscribeRef.current = scrollCapability.onLayoutReady(({ isInitial }) => {
        if (isInitial) {
          const chunk = getChunkFromUrl()
          if (chunk !== null) {
            scrollCapability.scrollToPage({
              pageNumber: chunk,
              behavior: "instant",
            })
            flashPage(chunk, scrollCapability)
            clearChunkParam()
          }
        }
      })
    }
  }, [])

  return { initializeFlash }
}
