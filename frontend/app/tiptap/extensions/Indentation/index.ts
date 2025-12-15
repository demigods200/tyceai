import { Node } from "@tiptap/pm/model"
import { Plugin, Transaction } from "@tiptap/pm/state"
import { Extension, isActive, isAtStartOfNode } from "@tiptap/react"

import { cmToPoints, convertCSSUnits } from "@/lib/docx/utils"

type ApplyIndentArg = {
  leftIndent?: number
  rightIndent?: number
  firstLineIndent?: number
}

function setIndentAttr(tr: Transaction, pos: number, { leftIndent, rightIndent, firstLineIndent }: ApplyIndentArg) {
  if (leftIndent !== undefined) {
    tr = tr.setNodeAttribute(pos, "leftIndent", leftIndent)
  }

  if (rightIndent !== undefined) {
    tr = tr.setNodeAttribute(pos, "rightIndent", rightIndent)
  }

  if (firstLineIndent !== undefined) {
    tr = tr.setNodeAttribute(pos, "firstLineIndent", firstLineIndent)
  }

  return tr
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    indentation: {
      /**
       * Add spacing before and after paragraph
       * @example editor.commands.setIndent()
       */
      setIndent: (options: ApplyIndentArg) => ReturnType
    }
  }
}

/**
 * This helps with rular functionality
 */
const Indentation = Extension.create({
  name: "indentation",

  addOptions() {
    return {
      types: ["textStyle"],
    }
  },

  parseHTML() {
    return [
      {
        style: "text-indent",
      },
      {
        style: "margin-left",
      },
      {
        style: "margin-right",
      },
    ]
  },

  addGlobalAttributes() {
    // List Item cannot have right indent otherwise all the nested lists will be squished
    // So we apply right indent on the paragraph that's inside the List Item
    // These attrs are in points
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          firstLineIndent: {
            default: 0,
            parseHTML: (element) => element.style.textIndent && convertCSSUnits(element.style.textIndent, "pt"),
            renderHTML: (attributes) => {
              if (!attributes.firstLineIndent) {
                return {}
              }

              return {
                style: `text-indent: ${attributes.firstLineIndent}pt`,
              }
            },
          },
          leftIndent: {
            default: 0,
            parseHTML: (element) => element.style.marginLeft && convertCSSUnits(element.style.marginLeft, "pt"),
            renderHTML: (attributes) => {
              if (!attributes.leftIndent) {
                return {}
              }

              return {
                style: `margin-left: ${attributes.leftIndent}pt`,
              }
            },
          },
          rightIndent: {
            default: 0,
            parseHTML: (element) => element.style.marginRight && convertCSSUnits(element.style.marginRight, "pt"),
            renderHTML: (attributes) => {
              if (!attributes.rightIndent) {
                return {}
              }

              return {
                style: `margin-right: ${attributes.rightIndent}pt`,
              }
            },
          },
        },
      },
      {
        types: ["table"],
        attributes: {
          leftIndent: {
            default: 0,
            parseHTML: (element) => element.style.marginLeft && convertCSSUnits(element.style.marginLeft, "pt"),
            renderHTML: (attributes) => {
              if (!attributes.leftIndent) {
                return {}
              }

              return {
                style: `margin-left: ${attributes.leftIndent}pt`,
              }
            },
          },
        },
      },
      {
        // handle indentation differently for list items
        types: ["listItem"],
        attributes: {
          firstLineIndent: {
            default: cmToPoints(0.5),
            parseHTML: (element) => element.style.paddingLeft && convertCSSUnits(element.style.paddingLeft, "pt"),
            renderHTML: (attributes) => {
              if (!attributes.firstLineIndent) {
                return {
                  // Microsoft word does this investigate why and how to handle it
                  // style: `padding-left: ${cmToPoints(1.25)}pt`,
                }
              }

              return {
                style: `padding-left: ${attributes.firstLineIndent}pt`,
              }
            },
          },
          absoluteLeftIndent: {
            default: 0,
            renderHTML: () => ({}),
          },
          leftIndent: {
            default: cmToPoints(1.25),
            parseHTML: (element) => {
              if (!element.style.marginLeft) {
                return
              }
              const firstline = convertCSSUnits(element.style.paddingLeft, "pt")
              const left = convertCSSUnits(element.style.marginLeft, "pt")

              return left + firstline
            },
            renderHTML: (attributes) => {
              return {
                style: `margin-left: ${attributes.leftIndent - (attributes.firstLineIndent || 0)}pt`,
              }
            },
          },
        },
      },
    ]
  },
  addCommands() {
    return {
      setIndent(options) {
        return ({ chain }) => {
          return chain()
            .command(({ state, tr }) => {
              let { from, to, $anchor, $from, $to } = state.selection

              function applyIndents(node: Node | null, pos: number) {
                if (["paragraph", "heading", "listItem"].includes(node?.type.name ?? "")) {
                  const parentNode = state.doc.nodeAt(pos - 1)
                  if (parentNode?.type.name === "listItem") {
                    // set right indent of paragraph
                    tr = setIndentAttr(tr, pos, { rightIndent: options.rightIndent })
                    pos--
                  }
                  tr = setIndentAttr(tr, pos, options)
                }
              }

              if (from === to) {
                let pos = $anchor.before()
                const node = state.doc.nodeAt(pos)
                applyIndents(node, pos)
                return true
              }

              state.doc.slice(from, to, false).content.descendants((node, pos) => {
                const absPos = from + pos - 1
                const absNode = state.doc.nodeAt(absPos)
                if (node.isText) {
                  return applyIndents(absNode, absPos)
                }
                applyIndents(absNode, absPos)
              })
              return true
            })
            .run()
        }
      },
    }
  },

  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        const { $anchor } = editor.state.selection
        const isDirectChild = $anchor.node($anchor.depth - 1)?.type.name === "page"

        if (!isDirectChild) {
          return false
        }

        if (!isActive(editor.state, "paragraph")) {
          return false
        }

        if (!isAtStartOfNode(editor.state)) {
          return false
        }

        if (!isActive(editor.state, "paragraph", { leftIndent: 0, firstLineIndent: 0 })) {
          return editor.commands.setIndent({ leftIndent: 0, firstLineIndent: 0 })
        }

        return false
      },
    }
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transactions, _, newState) {
          if (!transactions.some((tr) => tr.docChanged)) {
            return
          }

          const tr = newState.tr
          calculateAbsoluleLeftIndent(tr, tr.doc)
          return tr
        },
      }),
    ]
  },
})

function calculateAbsoluleLeftIndent(tr: Transaction, node: Node, leftIndent = 0, parentPos = 0, depth = 0) {
  node.descendants((node, pos) => {
    if (node.type.name === "listItem") {
      const absLeftIndent = leftIndent + node.attrs.leftIndent
      const absPos = parentPos + pos + depth
      tr.setNodeAttribute(absPos, "absoluteLeftIndent", absLeftIndent)
      calculateAbsoluleLeftIndent(tr, node, absLeftIndent, parentPos + pos, depth + 1)
      return false
    }
    return ["orderedList", "bulletList", "page"].includes(node.type.name)
  })
}

export default Indentation
