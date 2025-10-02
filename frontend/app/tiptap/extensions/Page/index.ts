import { Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import { cmToPixels } from "@/lib/docx/utils"
import Component from "./Component"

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
        default: 29.7,
      },
      pageWidth: {
        default: 21,
      },
      marginTop: {
        default: 2.54,
        parseHTML: (element) => element.getAttribute("data-margin-top"),
        renderHTML: (attributes) => {
          return {
            "data-margin-top": cmToPixels(attributes.marginTop),
          }
        },
      },
      marginBottom: {
        default: 2.54,
        parseHTML: (element) => element.getAttribute("data-margin-bottom"),
        renderHTML: (attributes) => {
          return {
            "data-margin-bottom": cmToPixels(attributes.marginBottom),
          }
        },
      },
      marginLeft: {
        default: 2.54,
        parseHTML: (element) => element.getAttribute("data-margin-left"),
        renderHTML: (attributes) => {
          return {
            "data-margin-left": cmToPixels(attributes.marginLeft),
          }
        },
      },
      marginRight: {
        default: 2.54,
        parseHTML: (element) => element.getAttribute("data-margin-right"),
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
