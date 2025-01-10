import { Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"

const Page = Node.create({
  name: "page",
  group: "page",
  content: "block+",
  topNode: true,
  parseHTML() {
    return [
      {
        tag: "section",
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
      attrs: {
        left: "10",
        right: "100",
      },
    })
  },
  addAttributes() {
    return {
      paddingTop: {
        default: "20",
        parseHTML: (element) => element.getAttribute("data-padding-top"),
        renderHTML: (attributes) => {
          return {
            "data-padding-top": attributes.paddingTop,
          }
        },
      },
      paddingBottom: {
        default: "20",
        parseHTML: (element) => element.getAttribute("data-padding-bottom"),
        renderHTML: (attributes) => {
          return {
            "data-padding-bottom": attributes.paddingBottom,
          }
        },
      },
      paddingLeft: {
        default: "20",
        parseHTML: (element) => element.getAttribute("data-padding-left"),
        renderHTML: (attributes) => {
          return {
            "data-padding-left": attributes.paddingLeft,
          }
        },
      },
      paddingRight: {
        default: "20",
        parseHTML: (element) => element.getAttribute("data-padding-right"),
        renderHTML: (attributes) => {
          return {
            "data-padding-right": attributes.paddingRight,
          }
        },
      },
    }
  },
  addCommands() {
    return {
      /** @returns {import("@tiptap/core").Command} */
      addNewPage:
        () =>
        ({ commands, state }) => {
          const pos = state.doc.resolve(state.selection.to).after(1)
          return commands.insertContentAt(pos, {
            type: "page",
            content: [{ type: "paragraph" }],
          })
        },
      /** @returns {import("@tiptap/core").Command} */
      deletePage:
        () =>
        ({ commands, state }) => {
          const pos = state.doc.resolve(state.selection.to).before(1)
          const node = state.doc.nodeAt(pos)
          if (node?.content.size === 2) {
            return commands.deleteNode("page")
          }
          return false
        },
      updatePadding:
        (padding) =>
        ({ commands }) => {
          return commands.updateAttributes("page", padding)
        },
    }
  },
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { state } = editor
        return false
      },
      "Ctrl-Enter": ({ editor }) => {
        return editor.commands.addNewPage()
      },
      Backspace: ({ editor }) => {
        return editor.commands.deletePage()
      },
    }
  },
})

export default Page
