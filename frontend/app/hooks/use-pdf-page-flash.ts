import { useCallback, useEffect, useRef } from "react"
import { PdfAnnotationBorderStyle, PdfAnnotationSubtype } from "@embedpdf/models"
import type { AnnotationCapability, PluginRegistry, ScrollCapability } from "@embedpdf/react-pdf-viewer"
import { useSearchParams } from "react-router"

const FLASH_DURATION_MS = 750
const FLASH_COLOR = "#64B5F6" // Blue
const FLASH_OPACITY_PEAK = 0.5

export function usePdfPageFlash(registry: PluginRegistry | null) {
  const [searchParams, setSearchParams] = useSearchParams()
  const chunk = searchParams.get("chunk") ? parseInt(searchParams.get("chunk")!, 10) : null

  const annotationCapabilityRef = useRef<AnnotationCapability | null>(null)
  const flashAnimationRef = useRef<number | null>(null)
  const flashAnnotationRef = useRef<{ pageIndex: number; id: string } | null>(null)
  const hasFlashedRef = useRef<number | null>(null)

  const getScrollCapability = () => {
    return registry?.getPlugin("scroll")?.provides?.() as ScrollCapability | undefined
  }

  const clearChunkParam = () => {
    setSearchParams(
      (prev) => {
        prev.delete("chunk")
        return prev
      },
      { replace: true },
    )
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

  const flashPage = (pageNumber: number, scrollCapabilityOverride?: ScrollCapability) => {
    const annotationCapability = annotationCapabilityRef.current
    const scrollCapability = scrollCapabilityOverride ?? getScrollCapability()

    if (!annotationCapability || !scrollCapability) return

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
    return () => clearFlash()
  }, [])

  // Reset hasFlashedRef when chunk is cleared so same page can be flashed again
  useEffect(() => {
    if (chunk === null) {
      hasFlashedRef.current = null
    }
  }, [chunk])

  // Navigate and flash when chunk changes
  useEffect(() => {
    if (chunk === null || !registry || hasFlashedRef.current === chunk) return

    const scrollCapability = getScrollCapability()
    if (!scrollCapability?.scrollToPage) return

    let handled = false
    const doFlash = () => {
      if (handled) return
      handled = true
      hasFlashedRef.current = chunk
      flashPage(chunk)
      clearChunkParam()
    }

    // If already on target page, flash immediately
    const currentPage = scrollCapability.getLayout?.()?.virtualItems?.[0]?.pageLayouts?.[0]?.pageNumber
    if (currentPage === chunk) {
      doFlash()
      return
    }

    const unsubscribe = scrollCapability.onPageChange?.(({ pageNumber }) => {
      if (pageNumber === chunk) doFlash()
    })

    scrollCapability.scrollToPage({ pageNumber: chunk, behavior: "smooth" })

    const fallbackTimeout = setTimeout(doFlash, 1500)

    return () => {
      clearTimeout(fallbackTimeout)
      unsubscribe?.()
    }
  }, [chunk, registry])

  // Called from handlePdfReady to set up annotation capability and initial navigation
  const initializeFlash = useCallback(
    (pluginRegistry: PluginRegistry) => {
      const annotationPlugin = pluginRegistry.getPlugin("annotation")
      annotationCapabilityRef.current = annotationPlugin?.provides?.() as AnnotationCapability | null

      const scrollPlugin = pluginRegistry.getPlugin("scroll")
      const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined

      if (scrollCapability?.onLayoutReady) {
        scrollCapability.onLayoutReady(({ isInitial }) => {
          if (isInitial && chunk !== null && hasFlashedRef.current !== chunk) {
            scrollCapability.scrollToPage({
              pageNumber: chunk,
              behavior: "instant",
            })
            hasFlashedRef.current = chunk
            flashPage(chunk, scrollCapability)
            clearChunkParam()
          }
        })
      }
    },
    [chunk],
  )

  return { initializeFlash }
}
