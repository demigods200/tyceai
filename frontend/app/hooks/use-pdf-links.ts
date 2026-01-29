import { useCallback, useEffect, useRef } from "react"
import type { CoreState, DocumentState, PluginRegistry } from "@embedpdf/core"
import {
  PdfActionType,
  PdfAnnotationSubtype,
  type PdfAnnotationObject,
  type PdfLinkAnnoObject,
  type Position,
} from "@embedpdf/models"
import type { InteractionManagerCapability } from "@embedpdf/plugin-interaction-manager"
import type { ScrollCapability } from "@embedpdf/plugin-scroll"

interface LinkAnnotationCache {
  [pageIndex: number]: PdfLinkAnnoObject[]
}

function isLinkAnnotation(anno: PdfAnnotationObject): anno is PdfLinkAnnoObject {
  return anno.type === PdfAnnotationSubtype.LINK
}

function isPointInRect(
  pos: Position,
  rect: { origin: { x: number; y: number }; size: { width: number; height: number } },
): boolean {
  const { origin, size } = rect
  return pos.x >= origin.x && pos.x <= origin.x + size.width && pos.y >= origin.y && pos.y <= origin.y + size.height
}

// Max distance (in page units) to consider a click vs drag
const CLICK_THRESHOLD = 5

export function usePdfLinks() {
  const registryRef = useRef<PluginRegistry | null>(null)
  const linkCacheRef = useRef<LinkAnnotationCache>({})
  const unsubscribeRef = useRef<(() => void) | null>(null)
  const storeUnsubscribeRef = useRef<(() => void) | null>(null)
  const pointerDownPosRef = useRef<{ x: number; y: number; pageIndex: number } | null>(null)

  const loadLinksForPage = useCallback(async (pageIndex: number) => {
    const registry = registryRef.current
    if (!registry) return

    // Check cache first
    if (linkCacheRef.current[pageIndex]) return

    const store = registry.getStore()
    const coreState = store.getState().core as CoreState
    const activeDocId = coreState.activeDocumentId
    if (!activeDocId) return

    const docState = coreState.documents[activeDocId] as DocumentState | undefined
    if (!docState?.document) return

    const engine = registry.getEngine()
    const page = docState.document.pages[pageIndex]
    if (!page) return

    try {
      const result = await engine.getPageAnnotations(docState.document, page).toPromise()
      const linkAnnotations = result.filter(isLinkAnnotation)
      linkCacheRef.current[pageIndex] = linkAnnotations
    } catch (error) {
      console.error(`Failed to load link annotations for page ${pageIndex}:`, error)
    }
  }, [])

  const handleLinkClick = useCallback((link: PdfLinkAnnoObject) => {
    const registry = registryRef.current
    if (!registry) return

    const scrollPlugin = registry.getPlugin("scroll")
    const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined

    const { target } = link
    if (!target) return

    if (target.type === "destination") {
      // Internal link via destination
      const { pageIndex } = target.destination
      scrollCapability?.scrollToPage({
        pageNumber: pageIndex + 1, // scrollToPage uses 1-based page numbers
        behavior: "smooth",
      })
    } else if (target.type === "action") {
      const { action } = target

      if (action.type === PdfActionType.Goto) {
        // Internal link via goto action
        const { pageIndex } = action.destination
        scrollCapability?.scrollToPage({
          pageNumber: pageIndex + 1,
          behavior: "smooth",
        })
      } else if (action.type === PdfActionType.URI) {
        // External link
        window.open(action.uri, "_blank", "noopener,noreferrer")
      } else if (action.type === PdfActionType.RemoteGoto) {
        // Link to another PDF - not supported
      }
    }
  }, [])

  const handleClick = useCallback(
    (pos: Position, pageIndex: number) => {
      const links = linkCacheRef.current[pageIndex]
      if (!links?.length) return

      // Find if click is within any link's rect
      for (const link of links) {
        if (isPointInRect(pos, link.rect)) {
          handleLinkClick(link)
          break
        }
      }
    },
    [handleLinkClick],
  )

  const setupClickHandlers = useCallback(
    (documentId: string) => {
      const registry = registryRef.current
      if (!registry) return

      const interactionPlugin = registry.getPlugin("interaction-manager")
      const interactionCapability = interactionPlugin?.provides?.() as InteractionManagerCapability | undefined
      if (!interactionCapability) return

      const scrollPlugin = registry.getPlugin("scroll")
      const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined
      if (!scrollCapability) return

      const totalPages = scrollCapability.getTotalPages()
      const unsubscribes: (() => void)[] = []

      // Register click handlers for each page
      for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
        const unsubscribe = interactionCapability.registerAlways({
          scope: {
            type: "page",
            documentId,
            pageIndex,
          },
          handlers: {
            onPointerDown: (pos, evt) => {
              // Only track left mouse button (button 0)
              const nativeEvt = evt as unknown as { button?: number }
              if (nativeEvt.button !== undefined && nativeEvt.button !== 0) return
              pointerDownPosRef.current = { x: pos.x, y: pos.y, pageIndex }
            },
            onClick: (pos, evt) => {
              // Only handle left clicks
              const nativeEvt = evt as unknown as { button?: number }
              if (nativeEvt.button !== undefined && nativeEvt.button !== 0) return

              // Check if this was a drag (moved too far from pointer down)
              const downPos = pointerDownPosRef.current
              if (downPos && downPos.pageIndex === pageIndex) {
                const distance = Math.sqrt(Math.pow(pos.x - downPos.x, 2) + Math.pow(pos.y - downPos.y, 2))
                if (distance > CLICK_THRESHOLD) return
              }

              handleClick(pos, pageIndex)
            },
            onPointerMove: (pos) => {
              // Check if hovering over a link to change cursor
              const links = linkCacheRef.current[pageIndex]
              if (!links?.length) return

              for (const link of links) {
                if (isPointInRect(pos, link.rect)) {
                  interactionCapability.setCursor("pdf-link", "pointer", 100)
                  return
                }
              }
              interactionCapability.removeCursor("pdf-link")
            },
            onPointerLeave: () => {
              interactionCapability.removeCursor("pdf-link")
            },
          },
        })
        unsubscribes.push(unsubscribe)
      }

      // Load links for initially visible pages
      const visiblePages = scrollCapability.getMetrics().visiblePages
      visiblePages.forEach((pageNum) => loadLinksForPage(pageNum - 1))

      // Load links as pages become visible
      const scrollUnsubscribe = scrollCapability.onScroll(({ metrics }) => {
        metrics.visiblePages.forEach((pageNum) => loadLinksForPage(pageNum - 1))
      })

      unsubscribeRef.current = () => {
        unsubscribes.forEach((unsub) => unsub())
        scrollUnsubscribe()
      }
    },
    [handleClick, loadLinksForPage],
  )

  const initializeLinks = useCallback(
    (pluginRegistry: PluginRegistry) => {
      // Cleanup previous
      unsubscribeRef.current?.()
      storeUnsubscribeRef.current?.()
      linkCacheRef.current = {}

      registryRef.current = pluginRegistry

      const scrollPlugin = pluginRegistry.getPlugin("scroll")
      const scrollCapability = scrollPlugin?.provides?.() as ScrollCapability | undefined

      if (scrollCapability?.onLayoutReady) {
        storeUnsubscribeRef.current = scrollCapability.onLayoutReady(({ isInitial, documentId }) => {
          if (isInitial) {
            linkCacheRef.current = {}
            setupClickHandlers(documentId)
          }
        })
      }
    },
    [setupClickHandlers],
  )

  useEffect(() => {
    return () => {
      unsubscribeRef.current?.()
      storeUnsubscribeRef.current?.()
    }
  }, [])

  return { initializeLinks }
}
