import { useCallback, useEffect, useRef } from "react"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { PdfAnnotationBorderStyle, PdfAnnotationSubtype } from "@embedpdf/models"
import type { AnnotationCapability, PluginRegistry, ScrollCapability } from "@embedpdf/react-pdf-viewer"

const FLASH_DURATION_MS = 750
const FLASH_COLOR = "#64B5F6" // Blue
const FLASH_OPACITY_PEAK = 0.5

export function usePdfPageFlash(registry: PluginRegistry | null, chunk: number | null) {
  const targetChunk = useWorkspaceStore((store) => store.targetChunk)
  const setTargetChunk = useWorkspaceStore((store) => store.setTargetChunk)

  const annotationCapabilityRef = useRef<AnnotationCapability | null>(null)
  const flashAnimationRef = useRef<number | null>(null)
  const flashAnnotationRef = useRef<{ pageIndex: number; id: string } | null>(null)

  const getScrollCapability = useCallback(() => {
    return registry?.getPlugin("scroll")?.provides?.() as ScrollCapability | undefined
  }, [registry])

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
          // Flash opacity starts goes from 0 to PEAK in the first 25% of the animation and then goes from PEAK to 0 in the last 75% of the animation
          const currentOpacity =
            progress < 0.25
              ? FLASH_OPACITY_PEAK * (progress / 0.25)
              : FLASH_OPACITY_PEAK * (1 - (progress - 0.25) / 0.75)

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

  useEffect(() => {
    return () => clearFlash()
  }, [clearFlash])

  // Navigate and flash when targetChunk changes
  useEffect(() => {
    if (targetChunk === null || !registry) return

    const scrollCapability = getScrollCapability()
    if (!scrollCapability?.scrollToPage) return

    let handled = false
    const doFlash = () => {
      if (handled) return
      handled = true
      flashPage(targetChunk)
      setTargetChunk(null)
    }

    // If already on target page, flash immediately
    const currentPage = scrollCapability.getLayout?.()?.virtualItems?.[0]?.pageLayouts?.[0]?.pageNumber
    if (currentPage === targetChunk) {
      doFlash()
      return
    }

    const unsubscribe = scrollCapability.onPageChange?.(({ pageNumber }) => {
      if (pageNumber === targetChunk) doFlash()
    })

    scrollCapability.scrollToPage({ pageNumber: targetChunk, behavior: "smooth" })

    const fallbackTimeout = setTimeout(doFlash, 5000)

    return () => {
      clearTimeout(fallbackTimeout)
      unsubscribe?.()
    }
  }, [targetChunk, flashPage, setTargetChunk, registry, getScrollCapability])

  // Called from handlePdfReady to set up annotation capability and initial navigation
  const initializeFlash = useCallback(
    (pluginRegistry: PluginRegistry) => {
      const annotationPlugin = pluginRegistry.getPlugin("annotation")
      annotationCapabilityRef.current = annotationPlugin?.provides?.() as AnnotationCapability | null

      const scrollPlugin = pluginRegistry.getPlugin("scroll")
      const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined

      if (scrollCapability?.onLayoutReady) {
        scrollCapability.onLayoutReady(({ isInitial }) => {
          const { targetChunk: storeTargetChunk, setTargetChunk: storeSetTargetChunk } = useWorkspaceStore.getState()
          const targetPage = storeTargetChunk ?? chunk

          if (isInitial && targetPage !== null) {
            scrollCapability.scrollToPage({
              pageNumber: targetPage,
              behavior: "instant",
            })
            flashPage(targetPage)
            if (storeTargetChunk !== null) {
              storeSetTargetChunk(null)
            }
          }
        })
      }
    },
    [chunk, flashPage],
  )

  return { initializeFlash }
}
