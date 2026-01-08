import { Extension } from "@tiptap/core"
import type { Node } from "@tiptap/pm/model"
import type { Transaction } from "@tiptap/pm/state"
import { Plugin as ProsemirrorPlugin, PluginKey as ProsemirrorPluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet, EditorView } from "@tiptap/pm/view"

interface Margins {
  top: number
  right: number
  bottom: number
  left: number
}

interface PageFormat {
  id: string
  width: number
  height: number
  margins: Margins
}

type PageFormatPreset = keyof typeof PAGE_FORMATS
type PageFormatInput = PageFormatPreset | PageFormat

interface PagesOptions {
  pageFormat: PageFormatInput
  headerHeight: number
  footerHeight: number
  pageGap: number
  footer: string | ((pageNumber: number, totalPages: number) => string)
  header: string | ((pageNumber: number, totalPages: number) => string)
  onPageFormatChange?: (format: PageFormatInput) => void
  pageBreakBackground: string
}

interface PagesStorage {
  pageFormat: PageFormatInput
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

interface PageConfig {
  width: number
  height: number
  margins: Margins
  headerHeight: number
  footerHeight: number
  pageGap: number
  footer: string | ((pageNumber: number, totalPages: number) => string)
  header: string | ((pageNumber: number, totalPages: number) => string)
  pageBreakBackground: string
}

interface NodeWithPage {
  node: Node
  pos: number
  page: number
}

interface PageStats {
  totalPages: number
  totalNodes: number
  nodesPerPage: Record<number, number>
  averageNodesPerPage: number
}

interface RangeSpanPagesResult {
  spans: boolean
  pages: number[]
}

interface PageStabilityCheck {
  stop: boolean
  stablePageCount?: number
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pages: {
      /**
       * Set page format
       * @example editor.commands.setPageFormat('A4')
       */
      setPageFormat: (format: PageFormatInput) => ReturnType
      /**
       * Set footer content
       * @example editor.commands.setFooter('{page}')
       */
      setFooter: (footer: string | ((pageNumber: number, totalPages: number) => string)) => ReturnType
      /**
       * Set header content
       * @example editor.commands.setHeader('Document Title')
       */
      setHeader: (header: string | ((pageNumber: number, totalPages: number) => string)) => ReturnType
      /**
       * Set page gap
       * @example editor.commands.setPageGap(50)
       */
      setPageGap: (gap: number) => ReturnType
      /**
       * Set header height
       * @example editor.commands.setHeaderHeight(50)
       */
      setHeaderHeight: (height: number) => ReturnType
      /**
       * Set footer height
       * @example editor.commands.setFooterHeight(50)
       */
      setFooterHeight: (height: number) => ReturnType
      /**
       * Set page break background color
       * @example editor.commands.setPageBreakBackground('#ffffff')
       */
      setPageBreakBackground: (backgroundColor: string) => ReturnType
    }
  }
}

const PageKit = Extension.create<{ pages?: Partial<PagesOptions> }>({
  name: "PageKit",
  addExtensions() {
    return [Pages.configure(this.options.pages)]
  },
})

const PAGE_COUNT_HISTORY: { pageCount: number; gap: number }[] = []
const HISTORY_LENGTH = 4
const STABLE_THRESHOLD = 50

let lastTimestamp = 0
let stablePageCountCache: number | null = null
const CACHE_DURATION = 2000

function checkPageStability(pageCount: number, gap: number): PageStabilityCheck {
  const now = Date.now()

  if (now < lastTimestamp && stablePageCountCache !== null) {
    return {
      stop: true,
      stablePageCount: stablePageCountCache,
    }
  }

  PAGE_COUNT_HISTORY.push({ pageCount, gap })

  if (PAGE_COUNT_HISTORY.length > HISTORY_LENGTH) {
    PAGE_COUNT_HISTORY.shift()
  }

  if (PAGE_COUNT_HISTORY.length === HISTORY_LENGTH) {
    const first = PAGE_COUNT_HISTORY[0]
    const last = PAGE_COUNT_HISTORY[HISTORY_LENGTH - 1]
    const pageCountIncreased = last.pageCount > first.pageCount
    const gapStable = Math.abs(last.gap - first.gap) < STABLE_THRESHOLD

    if (pageCountIncreased && gapStable) {
      const stableCount = Math.max(1, first.pageCount)
      PAGE_COUNT_HISTORY.length = 0
      lastTimestamp = now + CACHE_DURATION
      stablePageCountCache = stableCount

      return {
        stop: true,
        stablePageCount: stableCount,
      }
    }
  }

  return { stop: false }
}

function getRenderedPageCount(editorView: EditorView): number {
  const paginationContainer = editorView.dom.querySelector("[data-tiptap-pagination]")
  return paginationContainer ? paginationContainer.children.length : 0
}

const DPI = 96
const CM_PER_INCH = 2.54

function getDPI(): number {
  return typeof window !== "undefined" && window.devicePixelRatio ? Math.round(DPI * window.devicePixelRatio) : DPI
}

function convertCmToPixels(cm: number, dpi: number = getDPI()): number {
  return (cm * dpi) / CM_PER_INCH
}

const PAGE_FORMATS = {
  A4: {
    id: "A4",
    width: convertCmToPixels(21, 96),
    height: convertCmToPixels(29.7, 96),
    margins: {
      top: convertCmToPixels(2.5, 96),
      right: convertCmToPixels(2, 96),
      bottom: convertCmToPixels(2.5, 96),
      left: convertCmToPixels(2, 96),
    },
  },
  A3: {
    id: "A3",
    width: convertCmToPixels(29.7, 96),
    height: convertCmToPixels(42, 96),
    margins: {
      top: convertCmToPixels(2.5, 96),
      right: convertCmToPixels(2, 96),
      bottom: convertCmToPixels(2.5, 96),
      left: convertCmToPixels(2, 96),
    },
  },
  A5: {
    id: "A5",
    width: convertCmToPixels(14.8, 96),
    height: convertCmToPixels(21, 96),
    margins: {
      top: convertCmToPixels(2, 96),
      right: convertCmToPixels(1.5, 96),
      bottom: convertCmToPixels(2, 96),
      left: convertCmToPixels(1.5, 96),
    },
  },
  Letter: {
    id: "Letter",
    width: convertCmToPixels(21.59, 96),
    height: convertCmToPixels(27.94, 96),
    margins: {
      top: convertCmToPixels(2.54, 96),
      right: convertCmToPixels(2.54, 96),
      bottom: convertCmToPixels(2.54, 96),
      left: convertCmToPixels(2.54, 96),
    },
  },
  Legal: {
    id: "Legal",
    width: convertCmToPixels(21.59, 96),
    height: convertCmToPixels(35.56, 96),
    margins: {
      top: convertCmToPixels(2.54, 96),
      right: convertCmToPixels(2.54, 96),
      bottom: convertCmToPixels(2.54, 96),
      left: convertCmToPixels(2.54, 96),
    },
  },
  Tabloid: {
    id: "Tabloid",
    width: convertCmToPixels(27.94, 96),
    height: convertCmToPixels(43.18, 96),
    margins: {
      top: convertCmToPixels(2.54, 96),
      right: convertCmToPixels(2.54, 96),
      bottom: convertCmToPixels(2.54, 96),
      left: convertCmToPixels(2.54, 96),
    },
  },
}

function getPageConfig(config: PagesOptions & { pageFormat: PageFormatInput }): PageConfig {
  const format = typeof config.pageFormat === "string" ? PAGE_FORMATS[config.pageFormat] : config.pageFormat

  return {
    width: format.width,
    height: format.height,
    margins: format.margins,
    headerHeight: config.headerHeight ?? 50,
    footerHeight: config.footerHeight ?? 50,
    pageGap: config.pageGap ?? 50,
    footer: config.footer,
    header: config.header,
    pageBreakBackground: config.pageBreakBackground ?? "#fff",
  }
}

function calculatePageCount({
  view: editorView,
  options: extensionOptions,
  storage: extensionStorage,
}: {
  view: EditorView
  options: PagesOptions
  storage: PagesStorage
}): number {
  const config = getPageConfig({
    ...extensionOptions,
    pageFormat: extensionStorage.pageFormat,
  })

  const editorDom = editorView.dom
  const availableHeight =
    config.height - config.margins.top - config.margins.bottom - config.headerHeight - config.footerHeight

  const paginationContainer = editorDom.querySelector("[data-tiptap-pagination]")
  const currentPageCount = getRenderedPageCount(editorView)

  if (paginationContainer) {
    const lastElement = editorDom.lastElementChild
    const lastBreaker = paginationContainer.lastElementChild?.querySelector(".breaker")

    if (lastElement && lastBreaker) {
      const overflow = lastElement.getBoundingClientRect().bottom - lastBreaker.getBoundingClientRect().bottom
      const stabilityCheck = checkPageStability(currentPageCount, overflow)

      if (stabilityCheck.stop) {
        console.warn(
          `[Pages] A non-floatable element exceeds page height limits, this can cause pagination break.

Find out how to fix this: https://tiptap.dev/docs/pages/core-concepts/limitations

Read more about non-floating elements here: https://developer.mozilla.org/en-US/docs/Web/Guide/CSS/Block_formatting_context`,
        )
        return Math.max(1, stabilityCheck.stablePageCount ?? currentPageCount)
      }

      if (overflow > 0) {
        const additionalPages = Math.ceil(overflow / availableHeight)
        return Math.max(1, currentPageCount + additionalPages)
      }

      const OVERFLOW_TOLERANCE = -10
      const UNDERFLOW_THRESHOLD = -(config.height - 10)

      if (overflow > UNDERFLOW_THRESHOLD && overflow < OVERFLOW_TOLERANCE) {
        return Math.max(1, currentPageCount)
      }

      if (overflow < UNDERFLOW_THRESHOLD) {
        const pageHeightWithGap = config.height + 50
        const pagesToRemove = Math.floor(overflow / pageHeightWithGap)
        return Math.max(1, currentPageCount + pagesToRemove)
      }

      return Math.max(1, currentPageCount)
    }

    return 1
  }

  const totalScrollHeight = editorDom.scrollHeight
  const calculatedPages = Math.ceil(totalScrollHeight / availableHeight)

  return Math.max(1, calculatedPages)
}

function updateMinHeight(editorDom: HTMLElement): void {
  const paginationContainer = editorDom.querySelector("[data-tiptap-pagination]")

  if (paginationContainer) {
    const lastBreaker = paginationContainer.lastElementChild?.querySelector(".breaker") as HTMLElement

    if (lastBreaker) {
      const breakerBottom = lastBreaker.offsetTop + lastBreaker.offsetHeight
      editorDom.style.minHeight = `${breakerBottom}px`
    }
  }
}

const PAGE_COUNT_META_KEY = "PAGE_COUNT_META_KEY"
let mutationObserver: MutationObserver | null = null

function setupMutationObserver({
  view: editorView,
  options: extensionOptions,
  storage: extensionStorage,
}: {
  view: EditorView
  options: PagesOptions
  storage: PagesStorage
}): void {
  const mutationHandler: MutationCallback = (mutations) => {
    if (mutations.length > 0 && mutations[0].target) {
      const target = mutations[0].target as HTMLElement

      if (target.classList.contains(extensionStorage.uniqueId)) {
        const currentPages = getRenderedPageCount(editorView)
        const requiredPages = calculatePageCount({
          view: editorView,
          options: extensionOptions,
          storage: extensionStorage,
        })

        if (currentPages !== requiredPages) {
          const transaction = editorView.state.tr.setMeta(PAGE_COUNT_META_KEY, Date.now())
          editorView.dispatch(transaction)
        }

        updateMinHeight(target)
      }
    }
  }

  if (!mutationObserver) {
    mutationObserver = new MutationObserver(mutationHandler)
    mutationObserver.observe(editorView.dom, { attributes: true })
  }
}

function cleanupMutationObserver(): void {
  if (mutationObserver) {
    mutationObserver.disconnect()
    mutationObserver = null
  }
}

function applyPaginationStyles({
  view: editorView,
  options: extensionOptions,
  storage: extensionStorage,
}: {
  view: EditorView
  options: PagesOptions
  storage: PagesStorage
}): void {
  const editorDom = editorView.dom

  if (!editorDom.classList.contains(extensionStorage.uniqueId)) {
    editorDom.classList.add(extensionStorage.uniqueId)
  }

  const config = getPageConfig({
    ...extensionOptions,
    pageFormat: extensionStorage.pageFormat,
    pageGap: extensionStorage.pageGap,
    headerHeight: extensionStorage.headerHeight,
    footerHeight: extensionStorage.footerHeight,
    footer: extensionStorage.footer,
    header: extensionStorage.header,
    pageBreakBackground: extensionStorage.pageBreakBackground,
  })

  if (extensionStorage.styleElement && extensionStorage.styleElement.parentNode) {
    extensionStorage.styleElement.parentNode.removeChild(extensionStorage.styleElement)
  }

  const styleElement = document.createElement("style")
  styleElement.dataset.tiptapPaginationStyle = extensionStorage.uniqueId

  const uniqueClassSelector = `.${extensionStorage.uniqueId}`
  const pageMaxHeight =
    config.height - config.margins.top - config.margins.bottom - config.headerHeight - config.footerHeight - 20

  editorDom.style.setProperty("--page-max-height", `${pageMaxHeight}px`)

  styleElement.textContent = `
    ${uniqueClassSelector} {
      width: ${config.width}px;
      margin: 50px auto;
      background-color: #fff;
      border: 1px solid #e5e5e5;
      padding: 0px ${config.margins.right}px 0px ${config.margins.left}px;
    }

    ${uniqueClassSelector} .collaboration-carets__caret {
      border-left: 1px solid #0d0d0d;
      border-right: 1px solid #0d0d0d;
      margin-left: -1px;
      margin-right: -1px;
      pointer-events: none;
      position: relative;
      word-break: normal;
    }

    ${uniqueClassSelector} .collaboration-carets__label {
      border-radius: 3px 3px 3px 0;
      color: #0d0d0d;
      font-size: 12px;
      font-style: normal;
      font-weight: 600;
      left: -1px;
      line-height: normal;
      padding: 0.1rem 0.3rem;
      position: absolute;
      top: -1.4em;
      user-select: none;
      white-space: nowrap;
    }

    ${uniqueClassSelector} .tiptap-pagination-gap {
      border-top: 1px solid #e5e5e5;
      border-bottom: 1px solid #e5e5e5;
    }

    ${uniqueClassSelector} .tiptap-page-footer::after {
      color: #6b7280;
    }

    ${uniqueClassSelector} .tiptap-page-footer,
    ${uniqueClassSelector} .tiptap-page-header {
      background-color: hsl(var(--background));
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      padding: 0 ${config.margins.right}px 0 ${config.margins.left}px;
    }

    ${uniqueClassSelector} .tiptap-page-header-center,
    ${uniqueClassSelector} .tiptap-page-footer-center {
      flex: 1;
      text-align: center;
    }

    ${uniqueClassSelector} {
      counter-reset: page-number;
    }

    ${uniqueClassSelector} .tiptap-page-footer {
      counter-increment: page-number;
    }

    ${uniqueClassSelector} .tiptap-page-break:last-child .tiptap-pagination-gap {
      display: none;
    }

    ${uniqueClassSelector} .tiptap-page-break:last-child .tiptap-page-header {
      display: none;
    }

    ${uniqueClassSelector} p:has(br.ProseMirror-trailingBreak:only-child) {
      display: table;
      display: flow-root;
      width: 100%;
    }

    ${uniqueClassSelector} .tiptap-page-number::before {
      content: counter(page-number);
    }

    ${uniqueClassSelector} .tiptap-first-page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
    }

    ${uniqueClassSelector} .tiptap-page-header-center {
      flex: 1;
      text-align: center;
    }

    ${uniqueClassSelector} table {
      border-collapse: collapse;
      width: 100%;
      display: contents;
    }

    ${uniqueClassSelector} table tbody {
      width: 100%;
      display: contents;
    }

    ${uniqueClassSelector} table tbody tr, ${uniqueClassSelector} table tr {
      width: 100%;
      position: relative;
      box-sizing: border-box;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
    }

    ${uniqueClassSelector} table tbody tr td,
    ${uniqueClassSelector} table tbody tr th,
    ${uniqueClassSelector} table tr td,
    ${uniqueClassSelector} table tr th {
      box-sizing: border-box;
      position: relative;
    }
  `

  document.head.appendChild(styleElement)
  extensionStorage.styleElement = styleElement

  setupMutationObserver({
    view: editorView,
    options: extensionOptions,
    storage: extensionStorage,
  })

  updateMinHeight(editorView.dom)
}

function createPaginationDecorations({
  options: extensionOptions,
  storage: extensionStorage,
}: {
  options: PagesOptions
  storage: PagesStorage
}): Decoration[] {
  const config = getPageConfig({
    ...extensionOptions,
    pageFormat: extensionStorage.pageFormat,
    pageGap: extensionStorage.pageGap,
    headerHeight: extensionStorage.headerHeight,
    footerHeight: extensionStorage.footerHeight,
    footer: extensionStorage.footer,
    header: extensionStorage.header,
    pageBreakBackground: extensionStorage.pageBreakBackground,
  })

  return [
    Decoration.widget(
      0,
      (view) => {
        const pageGap = config.pageGap
        const headerHeight = config.headerHeight
        const footerHeight = config.footerHeight
        const contentHeight = config.height - config.margins.top - config.margins.bottom - headerHeight - footerHeight
        const pageBreakBackgroundColor = config.pageBreakBackground ?? "#ffffff"
        const pageWidth = config.width

        const paginationContainer = document.createElement("div")
        paginationContainer.dataset.tiptapPagination = "true"

        const createPageBreak = ({
          firstPage = false,
          pageNumber = 0,
          totalPages = 0,
        }: {
          firstPage?: boolean
          pageNumber?: number
          totalPages?: number
        }) => {
          const pageBreakDiv = document.createElement("div")
          pageBreakDiv.classList.add("tiptap-page-break")

          let footerDiv, gapDiv, headerDiv

          const pageDiv = document.createElement("div")
          pageDiv.classList.add("page")
          pageDiv.style.position = "relative"
          pageDiv.style.float = "left"
          pageDiv.style.clear = "both"
          pageDiv.style.marginTop = firstPage ? "0px" : `${contentHeight}px`
          pageDiv.dataset.pageNumber = pageNumber.toString()

          const breakerDiv = document.createElement("div")
          breakerDiv.classList.add("breaker")
          breakerDiv.style.width = `calc(${pageWidth}px)`
          breakerDiv.style.marginLeft = `-${config.margins.left}px`
          breakerDiv.style.position = "relative"
          breakerDiv.style.float = "left"
          breakerDiv.style.clear = "both"
          breakerDiv.style.left = "0px"
          breakerDiv.style.right = "0px"
          breakerDiv.style.zIndex = "2"
          breakerDiv.dataset.pageNumber = pageNumber.toString()

          if (!firstPage) {
            footerDiv = document.createElement("div")
            footerDiv.classList.add("tiptap-page-footer")
            footerDiv.style.height = `${footerHeight + config.margins.bottom}px`
            footerDiv.style.padding = `0 ${config.margins.right}px 0 ${config.margins.left}px`

            const footerContent =
              typeof config.footer === "function"
                ? config.footer(pageNumber, totalPages)
                : config.footer.replace("{page}", `${pageNumber}`).replace("{total}", `${totalPages}`)
            footerDiv.innerHTML = footerContent

            gapDiv = document.createElement("div")
            gapDiv.classList.add("tiptap-pagination-gap")
            gapDiv.style.height = `${pageGap}px`
            gapDiv.style.borderLeft = "1px solid"
            gapDiv.style.borderRight = "1px solid"
            gapDiv.style.position = "relative"
            gapDiv.style.setProperty("width", "calc(100% + 2px)", "important")
            gapDiv.style.left = "-1px"
            gapDiv.style.backgroundColor = pageBreakBackgroundColor
            gapDiv.style.borderLeftColor = pageBreakBackgroundColor
            gapDiv.style.borderRightColor = pageBreakBackgroundColor
          }

          headerDiv = document.createElement("div")
          headerDiv.classList.add("tiptap-page-header")
          headerDiv.style.height = `${headerHeight + config.margins.top}px`
          headerDiv.style.padding = `0 ${config.margins.right}px 0 ${config.margins.left}px`

          const headerContent =
            typeof config.header === "function"
              ? config.header(pageNumber + 1, totalPages)
              : config.header.replace("{page}", `${pageNumber + 1}`).replace("{total}", `${totalPages}`)
          headerDiv.innerHTML = headerContent

          const pageElements = firstPage ? [headerDiv] : [footerDiv, gapDiv, headerDiv]

          for (const element of pageElements) {
            if (element) {
              breakerDiv.append(element)
            }
          }

          pageBreakDiv.append(pageDiv, breakerDiv)
          return pageBreakDiv
        }

        const documentFragment = document.createDocumentFragment()
        const totalPageCount = calculatePageCount({
          view: view,
          options: extensionOptions,
          storage: extensionStorage,
        })

        let currentPageNumber = 0

        while (currentPageNumber < totalPageCount) {
          const pageBreak = createPageBreak({
            firstPage: currentPageNumber === 0,
            pageNumber: currentPageNumber,
            totalPages: totalPageCount - 1,
          })

          pageBreak.dataset.pageNumber = currentPageNumber.toString()
          documentFragment.appendChild(pageBreak.cloneNode(true))
          currentPageNumber += 1
        }

        paginationContainer.append(documentFragment)
        paginationContainer.id = "pages"

        return paginationContainer
      },
      { side: -1 },
    ),
  ]
}

class PageTracker {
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

function generateUniqueId(): string {
  const timestamp = Date.now().toString(36)
  const randomStr = Math.random().toString(36).substring(2, 9)
  return `tiptap-pages-${timestamp}-${randomStr}`
}

function isValidPageFormat(input: string): input is PageFormatPreset {
  return Object.prototype.hasOwnProperty.call(PAGE_FORMATS, input)
}

const hasPageRelatedMetadata = (transaction: Transaction): boolean => {
  return (
    transaction.getMeta("unique-id-change") ||
    transaction.getMeta("page-format-change") ||
    transaction.getMeta("footer-change") ||
    transaction.getMeta("header-change") ||
    transaction.getMeta("page-gap-change") ||
    transaction.getMeta("header-height-change") ||
    transaction.getMeta("footer-height-change") ||
    transaction.getMeta("page-break-background-change")
  )
}

const Pages = Extension.create<PagesOptions>({
  name: "pages",

  addOptions(): PagesOptions {
    return {
      pageFormat: "A4",
      headerHeight: 50,
      footerHeight: 50,
      pageGap: 50,
      footer: "{page}",
      header: "",
      onPageFormatChange: () => {},
      pageBreakBackground: "#ffffff",
    }
  },

  addStorage(): PagesStorage {
    return {
      pageFormat: this.options.pageFormat,
      footer: this.options.footer,
      header: this.options.header,
      pageGap: this.options.pageGap ?? 50,
      headerHeight: this.options.headerHeight ?? 50,
      footerHeight: this.options.footerHeight ?? 50,
      pageBreakBackground: this.options.pageBreakBackground ?? "#ffffff",
      uniqueId: generateUniqueId(),
      styleElement: null,
      pageTracker: new PageTracker(),
    }
  },

  onCreate() {
    const transaction = this.editor.view.state.tr.setMeta("unique-id-change", Date.now())
    this.editor.view.dispatch(transaction)

    applyPaginationStyles({
      view: this.editor.view,
      options: this.options,
      storage: this.storage,
    })

    this.storage.getCurrentPage = (debugMode: boolean) =>
      this.storage.pageTracker.getCurrentPage(this.editor.view, debugMode)
    this.storage.getPageForPosition = (position: number) =>
      this.storage.pageTracker.getPageForPosition(position, this.editor.view)
    this.storage.getNodesOnPage = (pageNumber: number) =>
      this.storage.pageTracker.getNodesOnPage(pageNumber, this.editor.view)
    this.storage.getPageStats = () => this.storage.pageTracker.getPageStats(this.editor.view)
    this.storage.doesRangeSpanPages = (fromPos: number, toPos: number) =>
      this.storage.pageTracker.doesRangeSpanPages(fromPos, toPos, this.editor.view)
    this.storage.getPageCount = () => this.storage.pageTracker.getPageCount(this.editor.view)
  },

  addCommands() {
    return {
      setPageFormat: (format: PageFormatInput) => () => {
        if (typeof format === "string" && !isValidPageFormat(format)) {
          console.warn("Rejected invalid page format input. No change applied.")
          return false
        }

        this.storage.pageFormat = format

        const transaction = this.editor.view.state.tr.setMeta("page-format-change", Date.now())
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
          options: this.options,
          storage: this.storage,
        })

        this.options.onPageFormatChange?.(format)

        return true
      },

      setFooter: (footer: string | ((pageNumber: number, totalPages: number) => string)) => () => {
        this.storage.footer = footer

        const transaction = this.editor.view.state.tr.setMeta("footer-change", Date.now())
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
          options: this.options,
          storage: this.storage,
        })

        return true
      },

      setHeader: (header: string | ((pageNumber: number, totalPages: number) => string)) => () => {
        this.storage.header = header

        const transaction = this.editor.view.state.tr.setMeta("header-change", Date.now())
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
          options: this.options,
          storage: this.storage,
        })

        return true
      },

      setPageGap: (gap: number) => () => {
        if (gap <= 0) {
          console.warn("Page gap must be greater than 0")
          return false
        }

        this.storage.pageGap = gap

        const transaction = this.editor.view.state.tr.setMeta("page-gap-change", Date.now())
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
          options: this.options,
          storage: this.storage,
        })

        return true
      },

      setHeaderHeight: (height: number) => () => {
        if (height <= 0) {
          console.warn("Header height must be greater than 0")
          return false
        }

        this.storage.headerHeight = height

        const transaction = this.editor.view.state.tr.setMeta("header-height-change", Date.now())
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
          options: this.options,
          storage: this.storage,
        })

        return true
      },

      setFooterHeight: (height: number) => () => {
        if (height <= 0) {
          console.warn("Footer height must be greater than 0")
          return false
        }

        this.storage.footerHeight = height

        const transaction = this.editor.view.state.tr.setMeta("footer-height-change", Date.now())
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
          options: this.options,
          storage: this.storage,
        })

        return true
      },

      setPageBreakBackground: (backgroundColor: string) => () => {
        this.storage.pageBreakBackground = backgroundColor

        const transaction = this.editor.view.state.tr.setMeta("page-break-background-change", Date.now())
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
          options: this.options,
          storage: this.storage,
        })

        return true
      },
    }
  },

  onDestroy() {
    cleanupMutationObserver()

    if (this.storage.styleElement && this.storage.styleElement.parentNode) {
      this.storage.styleElement.parentNode.removeChild(this.storage.styleElement)
      this.storage.styleElement = null
    }
  },

  addProseMirrorPlugins() {
    const options = this.options
    const editor = this.editor
    const storage = this.storage

    return [
      new ProsemirrorPlugin({
        key: new ProsemirrorPluginKey("pagination"),

        state: {
          init() {
            const decorations = createPaginationDecorations({
              options,
              storage,
            })
            return DecorationSet.create(editor.state.doc, decorations)
          },

          apply(transaction: Transaction, oldState: DecorationSet) {
            const requiredPages = calculatePageCount({
              view: editor.view,
              options,
              storage,
            })

            const currentPages = getRenderedPageCount(editor.view)

            if (requiredPages !== currentPages || hasPageRelatedMetadata(transaction)) {
              const decorations = createPaginationDecorations({
                options,
                storage,
              })
              return DecorationSet.create(transaction.doc, [...decorations])
            }

            return oldState
          },
        },

        props: {
          decorations(state) {
            return this.getState(state)
          },
        },
      }),
    ]
  },
})

export { Pages, PAGE_FORMATS, PageKit, convertCmToPixels }
