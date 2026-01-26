import { Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import { cmToPixels } from "@/lib/docx/utils"
import Component from "./Component"

// Default page dimensions in centimeters (A4 portrait)
export const DEFAULT_PAGE_WIDTH = 21
export const DEFAULT_PAGE_HEIGHT = 29.7
export const DEFAULT_MARGIN = 2.54

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    page: {
      /**
       * Update page margins
       * @example editor.commands.setMarkAndAttr()
       */
      updatePadding: (padding: Record<string, number>) => ReturnType
    }
  }
}

const Page = Node.create({
  name: "page",
  group: "page",
  content: "block+",
  topNode: false,
  marks: "insertion deletion modification",
  parseHTML() {
    return [
      {
        tag: "section[data-margin-top]",
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", HTMLAttributes, 0]
  },
  isolating: true,
  selectable: false,
  addNodeView() {
    return ReactNodeViewRenderer(Component, {
      className: "contents",
    })
  },
  addAttributes() {
    // these units are in centimeters
    return {
      pageHeight: {
        default: DEFAULT_PAGE_HEIGHT,
        parseHTML: (element) => element.dataset.pageHeight && parseFloat(element.dataset.pageHeight),
        renderHTML: ({ pageHeight }) => {
          return {
            "data-page-height": pageHeight,
          }
        },
      },
      pageWidth: {
        default: DEFAULT_PAGE_WIDTH,
        parseHTML: (element) => element.dataset.pageWidth && parseFloat(element.dataset.pageWidth),
        renderHTML: ({ pageWidth }) => {
          return {
            "data-page-width": pageWidth,
          }
        },
      },
      marginTop: {
        default: DEFAULT_MARGIN,
        parseHTML: (element) => element.dataset.marginTop && parseFloat(element.dataset.marginTop),
        renderHTML: (attributes) => {
          return {
            "data-margin-top": cmToPixels(attributes.marginTop),
          }
        },
      },
      marginBottom: {
        default: DEFAULT_MARGIN,
        parseHTML: (element) => element.dataset.marginBottom && parseFloat(element.dataset.marginBottom),
        renderHTML: (attributes) => {
          return {
            "data-margin-bottom": cmToPixels(attributes.marginBottom),
          }
        },
      },
      marginLeft: {
        default: DEFAULT_MARGIN,
        parseHTML: (element) => element.dataset.marginLeft && parseFloat(element.dataset.marginLeft),
        renderHTML: (attributes) => {
          return {
            "data-margin-left": cmToPixels(attributes.marginLeft),
          }
        },
      },
      marginRight: {
        default: DEFAULT_MARGIN,
        parseHTML: (element) => element.dataset.marginRight && parseFloat(element.dataset.marginRight),
        renderHTML: (attributes) => {
          return {
            "data-margin-right": cmToPixels(attributes.marginRight),
          }
        },
      },
    }
  },
  addCommands() {
    return {
      updatePadding:
        (padding) =>
        ({ commands }) => {
          return commands.updateAttributes("page", padding)
        },
    }
  },
  addProseMirrorPlugins() {
    return [] //[pageBreakPlugin(this.editor)]
  },
})

export default Page
