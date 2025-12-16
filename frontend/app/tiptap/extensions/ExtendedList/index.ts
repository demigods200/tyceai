import { listHelpers } from "@tiptap/extension-list-keymap"
import type { Node } from "@tiptap/pm/model"
import { Plugin } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"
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
            default: 1,
            parseHTML: (element) => {
              return (element as HTMLOListElement)?.start || 1
            },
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
              return null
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
  addProseMirrorPlugins() {
    return [
      new Plugin({
        state: {
          init: (_, { doc }) => fixListMarkerStyles(doc),
          apply: (tr, old) => (tr.docChanged ? fixListMarkerStyles(tr.doc) : old),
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

// This function applies paragraph styles to list item so that marker has matching styles
function fixListMarkerStyles(doc: Node) {
  const decorations: Decoration[] = []
  const markToCss: Record<string, string> = {
    bold: "font-weight: bold",
    italic: "font-style: italic",
  }

  doc.descendants((node, pos) => {
    if (node.type.name === "listItem") {
      if (node.children[0]?.type.name === "paragraph") {
        let style = []
        const paraAttr = node.children[0].attrs ?? {}
        const span = node.children[0]?.children[0]?.marks.find((mark) => mark.type.name === "textStyle")
        const marks = new Set(node.children[0]?.children[0]?.marks.map((mark) => mark.type.name))
        const spanAttr = span?.attrs ?? {}
        let { color = paraAttr.color, fontSize = paraAttr.fontSize, fontFamily = paraAttr.fontFamily } = spanAttr

        if (color) {
          style.push(`color: ${color}`)
        }
        if (fontFamily) {
          style.push(`font-family: ${fontFamily}`)
        }
        if (fontSize) {
          style.push(`font-size: ${fontSize}pt`)
        }
        style = style.concat(
          marks
            .values()
            .map((val) => markToCss[val])
            .toArray(),
        )
        decorations.push(Decoration.node(pos, pos + node.nodeSize, { style: style.join(";") }))
      }
    }
  })

  return DecorationSet.create(doc, decorations)
}

export default ExtendedList
