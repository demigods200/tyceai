import { listHelpers } from "@tiptap/extension-list"
import type { Node } from "@tiptap/pm/model"
import { Plugin } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"
import { Extension, isActive, isAtStartOfNode } from "@tiptap/react"
import { customAlphabet, urlAlphabet } from "nanoid"

const listMap: Record<string, string> = {
  1: "decimal",
  i: "lower-roman",
  I: "upper-roman",
  a: "lower-alpha",
  A: "upper-alpha",
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    extendedList: {
      restartNumbering: () => ReturnType
    }
  }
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
          // ref is useful to keep track of detached (splitted) lists and import & export
          // resetting ref will restart the numbering
          // not used in generate
          ref: {
            default: null,
            keepOnSplit: true,
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      restartNumbering:
        () =>
        ({ tr, state }) => {
          const listItem = listHelpers.findListItemPos("listItem", state)
          if (!listItem) {
            return false
          }
          const listPos = listItem.$pos.before(listItem.depth - 1)
          const listItemPos = listItem.$pos.before(listItem.depth)
          if (listPos + 1 === listItemPos) {
            // if list item is first child of list then reset ref
            tr.setNodeAttribute(listPos, "ref", null)
            return true
          }
          // else split the current list and reset ref
          const listNode = state.doc.nodeAt(listPos)!
          tr.split(listItemPos, 1, [{ type: listNode.type, attrs: { ref: null, type: listNode.attrs.type } }])
          return true
        },
    }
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

        const { leftIndent, firstLineIndent } = $anchor.node($anchor.depth - 1).attrs

        return editor.chain().liftListItem("listItem").setIndent({ firstLineIndent, leftIndent }).run()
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
        appendTransaction(_, _old, { tr }) {
          // keeps track of list item count/type by parent list
          // ref is used as reference to when to start the numbering and reset it
          const counter: Record<string, { start: number; type: string }> = {}
          tr.setMeta("addToHistory", false)
          tr.doc.descendants((node, pos) => {
            if (["orderedList", "bulletList"].includes(node.type.name)) {
              const $node = tr.doc.resolve(pos)
              const parentList = $node.node(-1)
              let depth = $node.depth

              let level = 0
              while (depth > 0) {
                const n = $node.node(depth)
                if (n && ["orderedList", "bulletList"].includes(n.type.name)) {
                  level++
                }
                depth--
              }
              let ref = node.attrs.ref
              if (parentList?.attrs.ref && parentList.attrs.ref !== ref) {
                ref = parentList.attrs.ref
                tr.setNodeAttribute(pos, "ref", ref)
              }

              if (!ref) {
                ref = customAlphabet(urlAlphabet)(8)
                const key = `${ref}-${level}`
                tr.setNodeAttribute(pos, "ref", ref)
                counter[key] = { type: node.attrs.type, start: node.childCount }
              } else {
                const key = `${ref}-${level}`
                counter[key] ??= { type: node.attrs.type, start: 0 }
                const start = node.attrs.start
                if (!start || start !== counter[key].start + 1) {
                  tr.setNodeAttribute(pos, "start", counter[key].start + 1)
                }
                if (counter[key].type !== node.attrs.type) {
                  tr.setNodeAttribute(pos, "type", counter[key].type)
                }
                counter[key].start = counter[key].start + node.childCount
              }
            }
          })
          if (tr.docChanged) {
            return tr
          }
        },
      }),
    ]
  },
})

// This function applies paragraph styles to list item so that marker has matching styles
function fixListMarkerStyles(doc: Node) {
  const decorations: Decoration[] = []
  const markToCss: Record<string, string> = {
    bold: "--font-weight: bold",
    italic: "--font-style: italic",
  }

  doc.descendants((node, pos) => {
    if (node.type.name === "listItem") {
      if (node.children[0]?.type.name === "paragraph") {
        let style = []
        const paraAttr = node.children[0].attrs ?? {}
        const span = node.children[0]?.children[0]?.marks.find((mark) => mark.type.name === "textStyle")
        const marks = new Set(node.children[0]?.children[0]?.marks.map((mark) => mark.type.name))
        const spanAttr = span?.attrs ?? {}
        let { color, fontSize, fontFamily } = spanAttr
        color ??= paraAttr.color
        fontSize ??= paraAttr.fontSize
        fontFamily ??= paraAttr.fontFamily

        if (color) {
          style.push(`--color: ${color}`)
        }
        if (fontFamily) {
          style.push(`--font-family: ${fontFamily}`)
        }
        if (fontSize) {
          style.push(`--font-size: ${fontSize}pt`)
        }
        style = style.concat(
          marks
            .values()
            .map((val) => markToCss[val])
            .filter(Boolean)
            .toArray(),
        )
        decorations.push(Decoration.node(pos, pos + node.nodeSize, { style: style.join(";") }))
      }
    }
  })

  return DecorationSet.create(doc, decorations)
}

export default ExtendedList
