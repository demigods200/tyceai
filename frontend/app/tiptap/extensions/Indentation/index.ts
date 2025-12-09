import { Node } from "@tiptap/pm/model"
import { Plugin, Transaction } from "@tiptap/pm/state"
import { Extension, isActive, isAtStartOfNode } from "@tiptap/react"

import { cmToPoints, pxToPoints } from "@/lib/docx/utils"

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

function parseIndent(marginLeft: string, paddingLeft: string) {
  const indents: Record<string, number | undefined> = { marginLeft: undefined, paddingLeft: undefined }
  const marginMatch = marginLeft.match(/calc\(0.75em.+(\S[0-9]+\.[0-9]+)(px|pt)\)/)
  if (marginMatch) {
    indents.marginLeft = parseFloat(marginMatch.at(1)!)
    if (marginMatch.at(2) === "px") {
      indents.marginLeft = pxToPoints(indents.marginLeft)
    }
  }

  const paddingMatch = paddingLeft?.match(/calc\(-0.75em.+(\S[0-9]+\.[0-9]+)(px|pt)\)/)
  if (paddingMatch) {
    indents.paddingLeft = parseFloat(paddingMatch.at(1)!)
    if (paddingMatch.at(2) === "px") {
      indents.paddingLeft = pxToPoints(indents.paddingLeft)
    }
    indents.paddingLeft = indents.marginLeft || 0 - indents.paddingLeft
  }
  if (indents.marginLeft) {
    indents.marginLeft += indents.paddingLeft || 0
  }
  return indents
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
            parseHTML: (element) => element.style.textIndent && parseFloat(element.style.textIndent),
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
            parseHTML: (element) => element.style.marginLeft && parseFloat(element.style.marginLeft),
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
            parseHTML: (element) => element.style.marginRight && parseFloat(element.style.marginRight),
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
            default: 10,
            parseHTML: (element) => element.style.marginLeft && parseFloat(element.style.marginLeft),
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
          absoluteFirstLineIndent: {
            default: 0,
            renderHTML: () => ({}),
          },
          firstLineIndent: {
            default: cmToPoints(0.5),
            parseHTML: (element) => {
              if (!element.style.paddingLeft) {
                return
              }

              const { paddingLeft } = parseIndent(element.style.marginLeft, element.style.paddingLeft)
              if (paddingLeft) {
                return paddingLeft
              }

              return parseFloat(element.style.paddingLeft)
            },
            renderHTML: (attributes) => {
              if (!attributes.firstLineIndent) {
                return {}
              }

              // if (attributes.leftIndent < attributes.firstLineIndent) {
              //   return {
              //     style: ``,
              //   }
              // }

              // for first line indent we can only set gap between list marker and text. so this calculates that gap
              // 0.75em is for minimum gap between list marker and text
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

              const { marginLeft } = parseIndent(element.style.marginLeft, element.style.paddingLeft)
              if (marginLeft) {
                return marginLeft
              }

              return parseFloat(element.style.marginLeft)
            },
            renderHTML: (attributes) => {
              // if (!attributes.firstLineIndent) {
              //   return {}
              // }

              // 0.75em is for minimum gap between list marker and text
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
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) {
            return
          }

          const tr = newState.tr
          normalizeIndents(tr, tr.doc)
          return tr
        },
      }),
    ]
  },
})

function normalizeIndents(
  tr: Transaction,
  node: Node,
  { firstLineIndent = 0, rightIndent = 0, leftIndent = 0 }: ApplyIndentArg = {},
  parentPos = 0,
  depth = 0,
) {
  node.descendants((node, pos) => {
    if (node.type.name === "listItem") {
      firstLineIndent += node.attrs.firstLineIndent
      leftIndent += node.attrs.leftIndent

      const absPos = parentPos + pos + depth

      tr.setNodeAttribute(absPos, "absoluteFirstLineIndent", firstLineIndent)
      tr.setNodeAttribute(absPos, "absoluteLeftIndent", leftIndent)

      normalizeIndents(tr, node, { leftIndent, rightIndent, firstLineIndent: leftIndent }, parentPos + pos, depth + 1)

      firstLineIndent = node.attrs.firstLineIndent
      leftIndent -= node.attrs.leftIndent
      return false
    }
    return ["orderedList", "bulletList", "page"].includes(node.type.name)
  })
}

export default Indentation
