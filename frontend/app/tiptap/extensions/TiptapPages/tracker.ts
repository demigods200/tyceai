import type { Node } from "@tiptap/pm/model"
import type { EditorView } from "@tiptap/pm/view"

import type { NodeWithPage, PageStats, RangeSpanPagesResult } from "./types"

export class PageTracker {
  getNodesOnPage(pageNumber: number, editorView: EditorView): NodeWithPage[] {
    const editorDom = editorView.dom
    const paginationContainer = editorDom.querySelector("[data-tiptap-pagination]") as HTMLElement

    if (!paginationContainer) {
      return pageNumber === 1 ? this.getAllNodesOnSinglePage(editorView, 1) : []
    }

    const pageBreakPositions = this.getPageBreakPositions(editorDom, paginationContainer)

    if (!pageBreakPositions.length) {
      return pageNumber === 1 ? this.getAllNodesOnSinglePage(editorView, 1) : []
    }

    const nodesOnPage: {
      node: Node
      pos: number
      page: number
    }[] = []

    editorView.state.doc.descendants((node, pos) => {
      if (!node.isBlock) return true

      const nodePage = this.calculateNodePage(node, pos, pageBreakPositions, editorView, editorDom)

      if (nodePage === pageNumber) {
        nodesOnPage.push({
          node,
          pos,
          page: nodePage,
        })
        return false
      }

      return true
    })

    return nodesOnPage
  }

  getPageForPosition(position: number, editorView: EditorView, debugMode: boolean = false): number {
    const editorDom = editorView.dom
    const paginationContainer = editorDom.querySelector("[data-tiptap-pagination]") as HTMLElement

    if (debugMode) {
      console.log(
        `[PageTracker] getPageForPosition - pos: ${position}, paginationContainer found:`,
        !!paginationContainer,
      )
    }

    if (!paginationContainer) {
      if (debugMode) {
        console.log("[PageTracker] No pagination container, returning page 1")
      }
      return 1
    }

    const pageBreakPositions = this.getPageBreakPositions(editorDom, paginationContainer)

    if (debugMode) {
      console.log("[PageTracker] Page break positions:", pageBreakPositions)
    }

    if (!pageBreakPositions.length) {
      if (debugMode) {
        console.log("[PageTracker] No page breaks, returning page 1")
      }
      return 1
    }

    const calculatedPage = this.calculatePageForPosition(position, pageBreakPositions, editorView, editorDom, debugMode)

    if (debugMode) {
      console.log(`[PageTracker] Calculated page: ${calculatedPage}`)
    }

    return calculatedPage
  }

  getCurrentPage(editorView: EditorView, debugMode: boolean = false): number {
    const { from } = editorView.state.selection

    if (debugMode) {
      console.log(`[PageTracker] getCurrentPage - cursor position: ${from}`)
    }

    const pageNumber = this.getPageForPosition(from, editorView, debugMode)

    if (debugMode) {
      console.log(`[PageTracker] getCurrentPage - calculated page: ${pageNumber}`)
    }

    return pageNumber
  }

  getPageCount(editorView: EditorView): number {
    const paginationContainer = editorView.dom.querySelector("[data-tiptap-pagination]")
    return paginationContainer ? Array.from(paginationContainer.querySelectorAll(".breaker")).length + 1 : 1
  }

  getPages(editorView: EditorView): number[] {
    const totalPages = this.getPageCount(editorView)
    const pagesWithContent = []

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      if (this.getNodesOnPage(pageNum, editorView).length > 0) {
        pagesWithContent.push(pageNum)
      }
    }

    return pagesWithContent
  }

  doesRangeSpanPages(fromPos: number, toPos: number, editorView: EditorView): RangeSpanPagesResult {
    const fromPage = this.getPageForPosition(fromPos, editorView)
    const toPage = this.getPageForPosition(toPos, editorView)

    if (fromPage === toPage) {
      return {
        spans: false,
        pages: [fromPage],
      }
    }

    const pagesInRange = []

    for (let pageNum = fromPage; pageNum <= toPage; pageNum++) {
      pagesInRange.push(pageNum)
    }

    return {
      spans: true,
      pages: pagesInRange,
    }
  }

  getPageStats(editorView: EditorView): PageStats {
    const totalPages = this.getPageCount(editorView)
    const pagesWithContent = this.getPages(editorView)
    const nodesPerPage: Record<number, number> = {}
    let totalNodes = 0

    for (const pageNum of pagesWithContent) {
      const nodesOnPage = this.getNodesOnPage(pageNum, editorView).length
      nodesPerPage[pageNum] = nodesOnPage
      totalNodes += nodesOnPage
    }

    const averageNodesPerPage = totalPages > 0 ? totalNodes / totalPages : 0

    return {
      totalPages,
      totalNodes,
      nodesPerPage,
      averageNodesPerPage: Math.round(averageNodesPerPage * 100) / 100,
    }
  }

  getAllNodesWithPages(editorView: EditorView): NodeWithPage[] {
    const allNodes = []
    const pagesWithContent = this.getPages(editorView)

    for (const pageNum of pagesWithContent) {
      const nodesOnPage = this.getNodesOnPage(pageNum, editorView)
      allNodes.push(...nodesOnPage)
    }

    return allNodes.sort((a, b) => a.pos - b.pos)
  }

  getClosestNodeOnSamePage(position: number, editorView: EditorView): NodeWithPage | undefined {
    const currentPage = this.getPageForPosition(position, editorView)
    const nodesOnPage = this.getNodesOnPage(currentPage, editorView)

    if (nodesOnPage.length === 0) {
      return undefined
    }

    let closestNode = nodesOnPage[0]
    let minDistance = Math.abs(closestNode.pos - position)

    for (const nodeInfo of nodesOnPage) {
      const distance = Math.abs(nodeInfo.pos - position)

      if (distance < minDistance) {
        minDistance = distance
        closestNode = nodeInfo
      }
    }

    return closestNode
  }

  getPageBreakPositions(editorDom: HTMLElement, paginationContainer: HTMLElement): number[] {
    const breakers = Array.from(paginationContainer.querySelectorAll('.breaker:not([data-page-number="0"])'))

    if ((console.log({ pageBreaks: breakers }), !breakers.length)) {
      return []
    }

    const editorRect = editorDom.getBoundingClientRect()

    return breakers.map((breaker) => breaker.getBoundingClientRect().bottom - editorRect.top + editorDom.scrollTop)
  }

  calculatePageForPosition(
    position: number,
    pageBreakPositions: number[],
    editorView: EditorView,
    editorDom: HTMLElement,
    debugMode: boolean = false,
  ): number {
    try {
      const coords = editorView.coordsAtPos(position)
      const editorRect = editorDom.getBoundingClientRect()
      const positionTop = coords.top - editorRect.top + editorDom.scrollTop

      if (debugMode) {
        console.log(
          `[PageTracker] calculatePageForPosition - pos: ${position}, positionTop: ${positionTop}, pageBreakBottoms:`,
          pageBreakPositions,
        )
      }

      let currentPage = 1

      for (let i = 0; i < pageBreakPositions.length; i++) {
        if (positionTop >= pageBreakPositions[i]) {
          currentPage = i + 2

          if (debugMode) {
            console.log(
              `[PageTracker] positionTop ${positionTop} >= pageBreakBottom[${i}] ${pageBreakPositions[i]}, page = ${currentPage}`,
            )
          }
        } else {
          if (debugMode) {
            console.log(
              `[PageTracker] positionTop ${positionTop} < pageBreakBottom[${i}] ${pageBreakPositions[i]}, stopping at page ${currentPage}`,
            )
          }
          break
        }
      }

      if (debugMode) {
        console.log(`[PageTracker] Final calculated page: ${currentPage}`)
      }

      return currentPage
    } catch (error) {
      if (debugMode) {
        console.log(`[PageTracker] Error getting coordinates for pos ${position}, using fallback:`, error)
      }
      return this.estimatePageForPosition(position, pageBreakPositions, editorView)
    }
  }

  calculateNodePage(
    node: Node,
    pos: number,
    pageBreakPositions: number[],
    editorView: EditorView,
    editorDom: HTMLElement,
    debugMode: boolean = false,
  ): number {
    try {
      const coords = editorView.coordsAtPos(pos)
      const editorRect = editorDom.getBoundingClientRect()
      const nodeTop = coords.top - editorRect.top + editorDom.scrollTop

      if (debugMode) {
        console.log(
          `[PageTracker] calculateNodePage - pos: ${pos}, nodeTop: ${nodeTop}, pageBreakBottoms:`,
          pageBreakPositions,
        )
      }

      let nodePage = 1

      for (let i = 0; i < pageBreakPositions.length; i++) {
        if (nodeTop >= pageBreakPositions[i]) {
          nodePage = i + 2

          if (debugMode) {
            console.log(
              `[PageTracker] nodeTop ${nodeTop} >= pageBreakBottom[${i}] ${pageBreakPositions[i]}, page = ${nodePage}`,
            )
          }
        } else {
          if (debugMode) {
            console.log(
              `[PageTracker] nodeTop ${nodeTop} < pageBreakBottom[${i}] ${pageBreakPositions[i]}, stopping at page ${nodePage}`,
            )
          }
          break
        }
      }

      if (debugMode) {
        console.log(`[PageTracker] Final calculated page: ${nodePage}`)
      }

      return nodePage
    } catch (error) {
      if (debugMode) {
        console.log(`[PageTracker] Error getting coordinates for pos ${pos}, using fallback:`, error)
      }
      return this.estimateNodePage(node, pos, pageBreakPositions, editorView)
    }
  }

  estimatePageForPosition(position: number, pageBreakPositions: number[], editorView: EditorView): number {
    const totalScrollHeight = editorView.dom.scrollHeight
    const estimatedTop = (position / editorView.state.doc.content.size) * totalScrollHeight

    let estimatedPage = 1

    for (let i = 0; i < pageBreakPositions.length && estimatedTop >= pageBreakPositions[i]; i++) {
      estimatedPage = i + 2
    }

    return estimatedPage
  }

  estimateNodePage(node: Node, pos: number, pageBreakPositions: number[], editorView: EditorView): number {
    const totalScrollHeight = editorView.dom.scrollHeight
    const estimatedTop = (pos / editorView.state.doc.content.size) * totalScrollHeight

    let estimatedPage = 1

    for (let i = 0; i < pageBreakPositions.length && estimatedTop >= pageBreakPositions[i]; i++) {
      estimatedPage = i + 2
    }

    return estimatedPage
  }

  getAllNodesOnSinglePage(editorView: EditorView, pageNum: number): NodeWithPage[] {
    const nodes: {
      node: Node
      pos: number
      page: number
    }[] = []

    editorView.state.doc.descendants((node, pos) => {
      if (node.isBlock) {
        nodes.push({
          node,
          pos,
          page: pageNum,
        })
      }
      return true
    })

    return nodes
  }
}
