import type { Node } from "@tiptap/pm/model"
import { Extension } from "@tiptap/react"

import { convertCSSUnits } from "@/lib/docx/utils"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    spacing: {
      /**
       * Add spacing before and after paragraph
       * @example editor.commands.setSpacing()
       */
      setSpacing: (args: { before?: number; after?: number }) => ReturnType
      /**
       * Add line spacing
       * @example editor.commands.setLineSpacing()
       */
      setLineSpacing: (space: number) => ReturnType
    }
  }
}

const Spacing = Extension.create({
  name: "spacing",

  addOptions() {
    return {
      types: ["paragraph", "heading", "listItem"],
    }
  },

  parseHTML() {
    return [
      {
        style: "margin-top",
      },
      {
        style: "margin-bottom",
      },
      {
        style: "line-height",
      },
    ]
  },

  addGlobalAttributes() {
    return [
      {
        types: ["heading", "paragraph"],
        attributes: {
          lineSpacing: {
            default: 1,
            parseHTML: (element) => {
              const lineHeight = element.style.lineHeight
              const fontSize = element.style.fontSize
              if (!lineHeight) {
                return 1
              }
              if (!fontSize || parseFloat(lineHeight).toString() === lineHeight) {
                const htmlLineHeight = parseFloat(lineHeight)
                return (htmlLineHeight * 5) / 6
              }
              return convertCSSUnits(lineHeight, "pt") / convertCSSUnits(fontSize, "pt")
            },
            renderHTML: (attributes) => {
              if (!attributes.lineSpacing) {
                return {}
              }

              return {
                style: `line-height: ${attributes.lineSpacing + attributes.lineSpacing * 0.2}`,
              }
            },
            keepOnSplit: true,
          },
          beforeSpacing: {
            default: 0,
            parseHTML: (element) => {
              let defaultValue = 10
              if (element.parentElement?.tagName === "TD") {
                defaultValue = 0
              }
              return parseInt(element.style.marginTop) || defaultValue
            },
            renderHTML: (attributes) => {
              if (!attributes.beforeSpacing) {
                return {}
              }

              return {
                style: `margin-top: ${attributes.beforeSpacing}pt`,
              }
            },
            keepOnSplit: true,
          },
          afterSpacing: {
            default: 0,
            parseHTML: (element) => {
              let defaultValue = 10
              if (element.parentElement?.tagName === "TD") {
                defaultValue = 0
              }
              return parseInt(element.style.marginBottom) || defaultValue
            },
            renderHTML: (attributes) => {
              if (!attributes.afterSpacing) {
                return {}
              }

              return {
                style: `margin-bottom: ${attributes.afterSpacing}pt`,
              }
            },
            keepOnSplit: true,
          },
        },
      },
      {
        types: ["listItem"],
        attributes: {
          lineSpacing: {
            default: 1.15,
            parseHTML: (element) => {
              const htmlLineHeight = parseFloat(element.style.lineHeight) || 1.38
              return (htmlLineHeight * 5) / 6
            },
            renderHTML: (attributes) => {
              if (!attributes.lineSpacing) {
                return {}
              }

              return {
                style: `line-height: ${attributes.lineSpacing + attributes.lineSpacing * 0.2}`,
              }
            },
            keepOnSplit: true,
          },
          beforeSpacing: {
            default: 0,
            parseHTML: (element) => parseInt(element.style.marginTop) || 10,
            renderHTML: (attributes) => {
              if (!attributes.beforeSpacing) {
                return {}
              }

              return {
                style: `margin-top: ${attributes.beforeSpacing}pt`,
              }
            },
            keepOnSplit: true,
          },
          afterSpacing: {
            default: 0,
            parseHTML: (element) => parseInt(element.style.marginBottom) || 10,
            renderHTML: (attributes) => {
              if (!attributes.afterSpacing) {
                return {}
              }

              return {
                style: `margin-bottom: ${attributes.afterSpacing}pt`,
              }
            },
            keepOnSplit: true,
          },
        },
      },
    ]
  },
  addCommands() {
    return {
      setSpacing:
        ({ before, after } = {}) =>
        ({ chain }) => {
          return chain()
            .command(({ state, tr }) => {
              let { from, to, $anchor } = state.selection

              const applySpacing = (node: Node | null, pos: number) => {
                if (this.options.types.includes(node?.type.name)) {
                  const parentNode = state.doc.nodeAt(pos - 1)
                  if (parentNode?.type.name === "listItem") {
                    pos--
                  }
                  if (before !== undefined) {
                    tr = tr.setNodeAttribute(pos, "beforeSpacing", before)
                  }
                  if (after !== undefined) {
                    tr = tr.setNodeAttribute(pos, "afterSpacing", after)
                  }
                }
              }

              if (from === to) {
                let pos = $anchor.before()
                const node = state.doc.nodeAt(pos)
                applySpacing(node, pos)
                return true
              }

              state.doc.slice(from, to, false).content.descendants((node, pos) => {
                const absPos = from + pos - 1
                const absNode = state.doc.nodeAt(absPos)
                if (node.isText) {
                  return applySpacing(absNode, absPos)
                }
                applySpacing(absNode, absPos)
              })
              return true
            })
            .run()
        },
      setLineSpacing:
        (space) =>
        ({ chain }) => {
          return chain()
            .command(({ state, tr }) => {
              let { from, to, $anchor } = state.selection

              const applyLineSpacing = (node: Node | null, pos: number) => {
                if (this.options.types.includes(node?.type.name)) {
                  const parentNode = state.doc.nodeAt(pos - 1)
                  if (parentNode?.type.name === "listItem") {
                    pos--
                  }
                  tr = tr.setNodeAttribute(pos, "lineSpacing", space)
                }
              }

              if (from === to) {
                let pos = $anchor.before()
                const node = state.doc.nodeAt(pos)
                applyLineSpacing(node, pos)
                return true
              }

              state.doc.slice(from, to, false).content.descendants((node, pos) => {
                const absPos = from + pos - 1
                const absNode = state.doc.nodeAt(absPos)
                if (node.isText) {
                  return applyLineSpacing(absNode, absPos)
                }
                applyLineSpacing(absNode, absPos)
              })
              return true
            })
            .run()
        },
    }
  },
})

export default Spacing
