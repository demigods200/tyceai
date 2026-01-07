import { useCallback, useEffect, useRef } from "react"
import { PdfAnnotationBorderStyle, PdfAnnotationSubtype } from "@embedpdf/models"
import type { AnnotationCapability, PluginRegistry, ScrollCapability } from "@embedpdf/react-pdf-viewer"

const FLASH_DURATION_MS = 750
const FLASH_COLOR = "#64B5F6"
const FLASH_OPACITY_PEAK = 0.5

function getChunkFromUrl(): number | null {
  const chunk = new URLSearchParams(window.location.search).get("chunk")
  return chunk ? parseInt(chunk, 10) : null
}

function clearChunkFromUrl() {
  const url = new URL(window.location.href)
  url.searchParams.delete("chunk")
  window.history.replaceState(null, "", url.toString())
}

export function usePdfPageFlash() {
  const annotationRef = useRef<AnnotationCapability | null>(null)
  const scrollRef = useRef<ScrollCapability | null>(null)
  const animationFrameRef = useRef<number | null>(null)
  const activeAnnotationRef = useRef<{ pageIndex: number; id: string } | null>(null)
  const readyRef = useRef(false)

  const clearFlash = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }
    if (activeAnnotationRef.current && annotationRef.current) {
      annotationRef.current.deleteAnnotation(activeAnnotationRef.current.pageIndex, activeAnnotationRef.current.id)
      activeAnnotationRef.current = null
    }
  }, [])

  const flashPage = useCallback(
    (pageNumber: number, scroll: ScrollCapability) => {
      const annotation = annotationRef.current
      if (!annotation) return

      clearFlash()

      const layout = scroll.getLayout()
      const pageLayout = layout.virtualItems
        .flatMap((item) => item.pageLayouts)
        .find((pl) => pl.pageNumber === pageNumber)
      if (!pageLayout) return

      const pageIndex = pageNumber - 1
      const id = `flash-${Date.now()}`

      annotation.createAnnotation(pageIndex, {
        type: PdfAnnotationSubtype.SQUARE,
        id,
        pageIndex,
        rect: { origin: { x: 0, y: 0 }, size: { width: pageLayout.width, height: pageLayout.height } },
        color: FLASH_COLOR,
        opacity: 0,
        strokeWidth: 0,
        strokeColor: "transparent",
        strokeStyle: PdfAnnotationBorderStyle.SOLID,
        flags: [],
      })

      activeAnnotationRef.current = { pageIndex, id }
      const startTime = performance.now()

      const animate = (now: number) => {
        const progress = Math.min((now - startTime) / FLASH_DURATION_MS, 1)
        if (progress < 1 && activeAnnotationRef.current) {
          const opacity =
            progress < 0.25
              ? FLASH_OPACITY_PEAK * (progress / 0.25)
              : FLASH_OPACITY_PEAK * (1 - (progress - 0.25) / 0.75)
          annotation.updateAnnotation(pageIndex, id, { opacity })
          animationFrameRef.current = requestAnimationFrame(animate)
        } else {
          clearFlash()
        }
      }

      animationFrameRef.current = requestAnimationFrame(animate)
    },
    [clearFlash],
  )

  const scrollAndFlash = useCallback(
    (chunk: number, scroll: ScrollCapability, behavior: "instant" | "smooth") => {
      clearChunkFromUrl()
      scroll.scrollToPage({ pageNumber: chunk, behavior })

      if (behavior === "instant") {
        flashPage(chunk, scroll)
        return
      }

      // For smooth scroll, wait until page is visible
      const unsubscribe = scroll.onPageChange?.((page) => {
        if (page.pageNumber === chunk) {
          unsubscribe?.()
          flashPage(chunk, scroll)
        }
      })
    },
    [flashPage],
  )

  useEffect(() => clearFlash, [clearFlash])

  // Handle same-PDF navigation (after initial load)
  useEffect(() => {
    const chunk = getChunkFromUrl()
    if (!readyRef.current || !chunk || !scrollRef.current) return
    scrollAndFlash(chunk, scrollRef.current, "smooth")
  })

  const initializeFlash = useCallback(
    (registry: PluginRegistry) => {
      readyRef.current = false
      annotationRef.current = registry.getPlugin("annotation")?.provides?.() as AnnotationCapability | null
      const scroll = registry.getPlugin("scroll")?.provides?.() as ScrollCapability | undefined
      scrollRef.current = scroll ?? null

      scroll?.onLayoutReady?.(({ isInitial }) => {
        if (!isInitial) return
        readyRef.current = true
        const chunk = getChunkFromUrl()
        if (chunk && scroll) scrollAndFlash(chunk, scroll, "instant")
      })
    },
    [scrollAndFlash],
  )

  return { initializeFlash }
}
