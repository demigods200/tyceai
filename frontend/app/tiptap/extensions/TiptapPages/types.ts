import type { Node } from "@tiptap/pm/model"

import type { PageTracker } from "./tracker"

export interface Margins {
  top: number
  right: number
  bottom: number
  left: number
}

export interface PagesOptions {
  marginTop: number
  marginRight: number
  marginBottom: number
  marginLeft: number
  pageHeight: number
  pageWidth: number
  headerHeight: number
  footerHeight: number
  pageGap: number
  footer: string | ((pageNumber: number, totalPages: number) => string)
  header: string | ((pageNumber: number, totalPages: number) => string)
  onPageFormatChange?: (format: Margins) => void
  pageBreakBackground: string
}

export interface PagesStorage {
  marginTop: number
  marginRight: number
  marginBottom: number
  marginLeft: number
  pageHeight: number
  pageWidth: number
  footer: string | ((pageNumber: number, totalPages: number) => string)
  header: string | ((pageNumber: number, totalPages: number) => string)
  pageGap: number
  headerHeight: number
  footerHeight: number
  pageBreakBackground: string
  uniqueId: string
  styleElement: HTMLStyleElement | null
  pageTracker: PageTracker
  getCurrentPage?: (debugMode?: boolean) => number
  getPageForPosition?: (position: number) => number
  getNodesOnPage?: (pageNumber: number) => Array<{ node: Node; pos: number; page: number }>
  getPageStats?: () => PageStats
  doesRangeSpanPages?: (fromPos: number, toPos: number) => { spans: boolean; pages: number[] }
  getPageCount?: () => number
}

export interface PageConfig {
  pageWidth: number
  pageHeight: number
  margins: Margins
  headerHeight: number
  footerHeight: number
  pageGap: number
  footer: string | ((pageNumber: number, totalPages: number) => string)
  header: string | ((pageNumber: number, totalPages: number) => string)
  pageBreakBackground: string
}

export interface NodeWithPage {
  node: Node
  pos: number
  page: number
}

export interface PageStats {
  totalPages: number
  totalNodes: number
  nodesPerPage: Record<number, number>
  averageNodesPerPage: number
}

export interface RangeSpanPagesResult {
  spans: boolean
  pages: number[]
}

export interface PageStabilityCheck {
  stop: boolean
  stablePageCount?: number
}
