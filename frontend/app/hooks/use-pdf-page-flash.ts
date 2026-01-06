import { useCallback, useEffect, useRef } from "react"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { PdfAnnotationBorderStyle, PdfAnnotationSubtype } from "@embedpdf/models"
import type { AnnotationCapability, PluginRegistry, ScrollCapability } from "@embedpdf/react-pdf-viewer"

const FLASH_DURATION_MS = 750
const FLASH_COLOR = "#64B5F6" // Blue
const FLASH_OPACITY_START = 0.5

export function usePdfPageFlash(registry: PluginRegistry | null, chunk: number | null) {
  const flashPageTarget = useWorkspaceStore((store) => store.flashPage)
  const setFlashPage = useWorkspaceStore((store) => store.setFlashPage)

  const annotationCapabilityRef = useRef<AnnotationCapability | null>(null)
  const flashAnimationRef = useRef<number | null>(null)
  const flashAnnotationRef = useRef<{ pageIndex: number; id: string } | null>(null)

  const getScrollCapability = useCallback(() => {
    return registry?.getPlugin("scroll")?.provides?.() as ScrollCapability | undefined
  }, [registry])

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
      const scrollCapability = getScrollCapability()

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
            progress < 0.25
              ? FLASH_OPACITY_START * (progress / 0.25)
              : FLASH_OPACITY_START * (1 - (progress - 0.25) / 0.75)

          annotationCapability.updateAnnotation(pageIndex, annotationId, {
            opacity: currentOpacity,
          })

          flashAnimationRef.current = requestAnimationFrame(animate)
        } else {
          clearFlash()
        }
      }

      flashAnimationRef.current = requestAnimationFrame(animate)
    },
    [clearFlash, getScrollCapability],
  )

  // Cleanup on unmount
  useEffect(() => {
    return () => clearFlash()
  }, [clearFlash])

  // Navigate and flash when flashPageTarget changes
  useEffect(() => {
    if (flashPageTarget === null || !registry) return

    const scrollCapability = getScrollCapability()
    if (!scrollCapability?.scrollToPage) return

    let settleTimeout: ReturnType<typeof setTimeout> | null = null
    let fallbackTimeout: ReturnType<typeof setTimeout> | null = null
    let unsubscribe: (() => void) | null = null

    const triggerFlash = () => {
      settleTimeout = setTimeout(() => {
        flashPage(flashPageTarget)
        setFlashPage(null)
        unsubscribe?.()
        if (fallbackTimeout) clearTimeout(fallbackTimeout)
      }, 0)
    }

    const currentPage = scrollCapability.getLayout?.()?.virtualItems?.[0]?.pageLayouts?.[0]?.pageNumber
    if (currentPage === flashPageTarget) {
      flashPage(flashPageTarget)
      setFlashPage(null)
      return
    }

    unsubscribe =
      scrollCapability.onPageChange?.(({ pageNumber }) => {
        if (pageNumber === flashPageTarget) {
          triggerFlash()
        }
      }) ?? null

    scrollCapability.scrollToPage({
      pageNumber: flashPageTarget,
      behavior: "smooth",
    })

    fallbackTimeout = setTimeout(() => {
      flashPage(flashPageTarget)
      setFlashPage(null)
      unsubscribe?.()
    }, 5000)

    return () => {
      if (settleTimeout) clearTimeout(settleTimeout)
      if (fallbackTimeout) clearTimeout(fallbackTimeout)
      unsubscribe?.()
    }
  }, [flashPageTarget, flashPage, setFlashPage, registry, getScrollCapability])

  // Called from handlePdfReady to set up annotation capability and initial navigation
  const initializeFlash = useCallback(
    (pluginRegistry: PluginRegistry) => {
      const annotationPlugin = pluginRegistry.getPlugin("annotation")
      annotationCapabilityRef.current = annotationPlugin?.provides?.() as AnnotationCapability | null

      const scrollPlugin = pluginRegistry.getPlugin("scroll")
      const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined

      if (scrollCapability?.onLayoutReady) {
        scrollCapability.onLayoutReady(({ isInitial }) => {
          const { flashPage: storeFlashPage, setFlashPage: storeSetFlashPage } = useWorkspaceStore.getState()
          const targetPage = storeFlashPage ?? chunk

          if (isInitial && targetPage !== null) {
            scrollCapability.scrollToPage({
              pageNumber: targetPage,
              behavior: "instant",
            })
            flashPage(targetPage)
            if (storeFlashPage !== null) {
              storeSetFlashPage(null)
            }
          }
        })
      }
    },
    [chunk, flashPage],
  )

  return { initializeFlash }
}
