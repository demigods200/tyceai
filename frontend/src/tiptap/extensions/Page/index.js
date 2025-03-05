import { Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"
import { pageBreakPlugin } from "./page-break-plugin"

const Page = Node.create({
  name: "page",
  group: "page",
  content: "block+",
  topNode: false,
  parseHTML() {
    return [
      {
        tag: "section[data-margin-top]",
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ["section", HTMLAttributes, 0]
  },
  isolating: true,
  selectable: false,
  addNodeView() {
    return ReactNodeViewRenderer(Component, {
      className: "contents",
    })
  },
  addAttributes() {
    return {
      showGenerated: {
        default: false,
        parseHTML: (element) => element.dataset.showGenerated,
        renderHTML: (attributes) => {
          return {
            "data-show-generated": attributes.showGenerated,
          }
        },
      },
      pageHeight: {
        default: 842 * 1.5
      },
      pageWidth: {
        default: 595 * 1.5
      },
      marginTop: {
        default: 96,
        parseHTML: (element) => element.getAttribute("data-margin-top"),
        renderHTML: (attributes) => {
          return {
            "data-margin-top": attributes.marginTop,
          }
        },
      },
      marginBottom: {
        default: 96,
        parseHTML: (element) => element.getAttribute("data-margin-bottom"),
        renderHTML: (attributes) => {
          return {
            "data-margin-bottom": attributes.marginBottom,
          }
        },
      },
      marginLeft: {
        default: 96,
        parseHTML: (element) => element.getAttribute("data-margin-left"),
        renderHTML: (attributes) => {
          return {
            "data-margin-left": attributes.marginLeft,
          }
        },
      },
      marginRight: {
        default: 96,
        parseHTML: (element) => element.getAttribute("data-margin-right"),
        renderHTML: (attributes) => {
          return {
            "data-margin-right": attributes.marginRight,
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
    return [pageBreakPlugin(this.editor)]
  },
})

export default Page
