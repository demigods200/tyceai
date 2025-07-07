import { listHelpers } from "@tiptap/extension-list-keymap"
import { Extension, isActive, isAtStartOfNode } from "@tiptap/react"

const listMap: Record<string, string> = {
  1: "decimal",
  i: "lower-roman",
  I: "upper-roman",
  a: "lower-alpha",
  A: "upper-alpha",
}

/**
 * This allows us to attach extra attributes (start, type) to lists for better formatting
 * It will help in future to create complex list styles
 */
const ExtendedList = Extension.create({
  name: "extendedList",

  addOptions() {
    return {
      types: ["textStyle"],
    }
  },

  addGlobalAttributes() {
    return [
      {
        types: ["orderedList", "bulletList"],
        attributes: {
          start: {
            default: 0,
            parseHTML: (element) => element.getAttribute("start"),
            renderHTML: (attributes) => {
              if (!attributes.start) {
                return {}
              }

              return {
                start: attributes.start,
              }
            },
          },
          type: {
            default: null,
            parseHTML: (element) => {
              if (element.style.listStyleType) {
                return element.style.listStyleType
              }
              return element.tagName.toLowerCase() === "ol" ? "decimal" : "disc"
            },
            renderHTML: (attributes) => {
              if (!attributes.type) {
                return {}
              }

              return {
                style: `list-style-type: ${listMap[attributes.type as string] ?? attributes.type}`,
              }
            },
          },
        },
      },
    ]
  },

  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        if (isActive(editor.state, "paragraph") && !isActive(editor.state, "listItem")) {
          return listHelpers.handleBackspace(editor, "listItem", ["orderedList", "bulletList"])
        }

        if (!isActive(editor.state, "listItem")) {
          return false
        }

        if (!isAtStartOfNode(editor.state)) {
          return false
        }

        const { $anchor } = editor.state.selection

        const { leftIndent } = $anchor.node($anchor.depth - 1).attrs

        return editor.chain().liftListItem("listItem").setIndent({ firstLineIndent: 0, leftIndent: leftIndent }).run()
      },
    }
  },
})

export default ExtendedList
