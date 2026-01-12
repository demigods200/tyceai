import { Extension } from "@tiptap/core"
import type { Transaction } from "@tiptap/pm/state"
import { Plugin as ProsemirrorPlugin, PluginKey as ProsemirrorPluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet, EditorView } from "@tiptap/pm/view"

import { PageTracker } from "./tracker"
import type { Margins, PagesOptions, PagesStorage, PageStabilityCheck } from "./types"
import { convertCmToPixels, PAGE_FORMATS } from "./utils"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pages: {
      /**
       * Set page format
       * @example editor.commands.setPageFormat('A4')
       */
      setMargin: (format: Margins) => ReturnType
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

function calculatePageCount({
  view: editorView,
  storage: extensionStorage,
}: {
  view: EditorView
  storage: PagesStorage
}): number {
  const config = extensionStorage

  const editorDom = editorView.dom
  const availableHeight =
    config.pageHeight - config.marginTop - config.marginBottom - config.headerHeight - config.footerHeight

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
      const UNDERFLOW_THRESHOLD = -(config.pageHeight - 10)

      if (overflow > UNDERFLOW_THRESHOLD && overflow < OVERFLOW_TOLERANCE) {
        return Math.max(1, currentPageCount)
      }

      if (overflow < UNDERFLOW_THRESHOLD) {
        const pageHeightWithGap = config.pageHeight + 50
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
  storage: extensionStorage,
}: {
  view: EditorView
  storage: PagesStorage
}): void {
  const mutationHandler: MutationCallback = (mutations) => {
    if (mutations.length > 0 && mutations[0].target) {
      const target = mutations[0].target as HTMLElement

      if (target.classList.contains(extensionStorage.uniqueId)) {
        const currentPages = getRenderedPageCount(editorView)
        const requiredPages = calculatePageCount({
          view: editorView,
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
  storage: extensionStorage,
}: {
  view: EditorView
  storage: PagesStorage
}): void {
  const editorDom = editorView.dom

  if (!editorDom.classList.contains(extensionStorage.uniqueId)) {
    editorDom.classList.add(extensionStorage.uniqueId)
  }

  const config = extensionStorage

  if (extensionStorage.styleElement && extensionStorage.styleElement.parentNode) {
    extensionStorage.styleElement.parentNode.removeChild(extensionStorage.styleElement)
  }

  const styleElement = document.createElement("style")
  styleElement.dataset.tiptapPaginationStyle = extensionStorage.uniqueId

  const uniqueClassSelector = `.${extensionStorage.uniqueId}`
  const pageMaxHeight =
    config.pageHeight - config.marginTop - config.marginBottom - config.headerHeight - config.footerHeight - 20

  editorDom.style.setProperty("--page-max-height", `${pageMaxHeight}px`)

  styleElement.textContent = `
    ${uniqueClassSelector} {
      width: ${config.pageWidth}px;
      margin: 50px auto;
      background-color: #fff;
      border: 1px solid #e5e5e5;
      padding: 0px ${config.marginRight}px 0px ${config.marginLeft}px;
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
      padding: 0 ${config.marginRight}px 0 ${config.marginLeft}px;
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
    storage: extensionStorage,
  })

  updateMinHeight(editorView.dom)
}

function createPaginationDecorations({ storage: extensionStorage }: { storage: PagesStorage }): Decoration[] {
  const config = extensionStorage

  return [
    Decoration.widget(
      0,
      (view) => {
        const pageGap = config.pageGap
        const headerHeight = config.headerHeight
        const footerHeight = config.footerHeight
        const contentHeight = config.pageHeight - config.marginTop - config.marginBottom - headerHeight - footerHeight
        const pageBreakBackgroundColor = config.pageBreakBackground ?? "#ffffff"
        const pageWidth = config.pageWidth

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
          breakerDiv.style.marginLeft = `-${config.marginLeft}px`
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
            footerDiv.style.height = `${footerHeight + config.marginBottom}px`
            footerDiv.style.padding = `0 ${config.marginRight}px 0 ${config.marginLeft}px`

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
            gapDiv.style.width = "100%"
            gapDiv.style.left = "-1px"
            gapDiv.style.backgroundColor = pageBreakBackgroundColor
            gapDiv.style.borderLeftColor = pageBreakBackgroundColor
            gapDiv.style.borderRightColor = pageBreakBackgroundColor
          }

          headerDiv = document.createElement("div")
          headerDiv.classList.add("tiptap-page-header")
          headerDiv.style.height = `${headerHeight + config.marginTop}px`
          headerDiv.style.padding = `0 ${config.marginRight}px 0 ${config.marginLeft}px`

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

function generateUniqueId(): string {
  const timestamp = Date.now().toString(36)
  const randomStr = Math.random().toString(36).substring(2, 9)
  return `tiptap-pages-${timestamp}-${randomStr}`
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

const Pages = Extension.create<PagesOptions, PagesStorage>({
  name: "pages",

  addOptions(): PagesOptions {
    return {
      marginTop: convertCmToPixels(2.5, 96),
      marginRight: convertCmToPixels(2, 96),
      marginBottom: convertCmToPixels(2.5, 96),
      marginLeft: convertCmToPixels(2, 96),
      pageWidth: convertCmToPixels(21, 96),
      pageHeight: convertCmToPixels(29.7, 96),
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
      marginTop: this.options.marginTop,
      marginRight: this.options.marginRight,
      marginBottom: this.options.marginBottom,
      marginLeft: this.options.marginLeft,
      pageHeight: this.options.pageHeight,
      pageWidth: this.options.pageWidth,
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

  addGlobalAttributes() {
    return [
      {
        types: ["doc"],
        attributes: {
          pageHeight: {
            default: 29.7,
          },
          pageWidth: {
            default: 21,
          },
          marginTop: {
            default: 2.54,
          },
          marginBottom: {
            default: 2.54,
          },
          marginLeft: {
            default: 2.54,
          },
          marginRight: {
            default: 2.54,
          },
        },
      },
    ]
  },
  onUpdate(event) {
    const { marginTop, marginBottom, marginLeft, marginRight, pageHeight, pageWidth } = event.editor.state.doc.attrs
    this.storage = {
      ...this.storage,
      marginTop: convertCmToPixels(marginTop, 96),
      marginBottom: convertCmToPixels(marginBottom, 96),
      marginLeft: convertCmToPixels(marginLeft, 96),
      marginRight: convertCmToPixels(marginRight, 96),
      pageHeight: convertCmToPixels(pageHeight, 96),
      pageWidth: convertCmToPixels(pageWidth, 96),
    }
    applyPaginationStyles({
      view: this.editor.view,
      storage: this.storage,
    })
  },

  onCreate() {
    const { marginTop, marginBottom, marginLeft, marginRight, pageHeight, pageWidth } = this.editor.state.doc.attrs
    const transaction = this.editor.view.state.tr.setMeta("unique-id-change", Date.now())
    this.editor.view.dispatch(transaction)
    this.storage = {
      ...this.storage,
      marginTop: convertCmToPixels(marginTop, 96),
      marginBottom: convertCmToPixels(marginBottom, 96),
      marginLeft: convertCmToPixels(marginLeft, 96),
      marginRight: convertCmToPixels(marginRight, 96),
      pageHeight: convertCmToPixels(pageHeight, 96),
      pageWidth: convertCmToPixels(pageWidth, 96),
    }

    applyPaginationStyles({
      view: this.editor.view,
      storage: this.storage,
    })

    this.storage.getCurrentPage = (debugMode?: boolean) =>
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
      setPageSize: (height: number, width: number) => () => {
        this.storage.pageHeight = convertCmToPixels(height, 96)
        this.storage.pageWidth = convertCmToPixels(width, 96)

        const transaction = this.editor.view.state.tr.setMeta("page-format-change", Date.now())
        transaction.setDocAttribute("pageHeight", height)
        transaction.setDocAttribute("pageWidth", width)
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
          storage: this.storage,
        })

        // this.options.onPageFormatChange?.();

        return true
      },
      setMargin:
        ({ top, left, right, bottom }: Margins) =>
        () => {
          this.storage.marginTop = convertCmToPixels(top, 96)
          this.storage.marginBottom = convertCmToPixels(bottom, 96)
          this.storage.marginLeft = convertCmToPixels(left, 96)
          this.storage.marginRight = convertCmToPixels(right, 96)

          const transaction = this.editor.view.state.tr.setMeta("page-format-change", Date.now())
          transaction.setDocAttribute("marginTop", top)
          transaction.setDocAttribute("marginBottom", bottom)
          transaction.setDocAttribute("marginLeft", left)
          transaction.setDocAttribute("marginRight", right)
          this.editor.view.dispatch(transaction)

          applyPaginationStyles({
            view: this.editor.view,
            storage: this.storage,
          })

          this.options.onPageFormatChange?.({ top, left, right, bottom })

          return true
        },

      setFooter: (footer: string | ((pageNumber: number, totalPages: number) => string)) => () => {
        this.storage.footer = footer

        const transaction = this.editor.view.state.tr.setMeta("footer-change", Date.now())
        this.editor.view.dispatch(transaction)

        applyPaginationStyles({
          view: this.editor.view,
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
    const editor = this.editor
    const storage = this.storage

    return [
      new ProsemirrorPlugin({
        key: new ProsemirrorPluginKey("pagination"),

        state: {
          init() {
            const decorations = createPaginationDecorations({
              storage,
            })
            return DecorationSet.create(editor.state.doc, decorations)
          },

          apply(transaction: Transaction, oldState: DecorationSet) {
            const requiredPages = calculatePageCount({
              view: editor.view,
              storage,
            })

            const currentPages = getRenderedPageCount(editor.view)

            if (requiredPages !== currentPages || hasPageRelatedMetadata(transaction)) {
              const decorations = createPaginationDecorations({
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

export { Pages, PAGE_FORMATS, PageKit }
