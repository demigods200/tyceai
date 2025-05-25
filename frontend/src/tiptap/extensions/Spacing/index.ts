import { EditorState, Transaction } from "@tiptap/pm/state"
import { Extension } from "@tiptap/react"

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
            default: 10,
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
            default: 10,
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
              if (from === to) {
                let pos = $anchor.before()
                const node = state.doc.nodeAt(pos)
                if (this.options.types.includes(node.type.name)) {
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
                return true
              }
              state.doc.nodesBetween(from, to, (node, pos) => {
                if (this.options.types.includes(node.type.name)) {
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
              if (from === to) {
                let pos = $anchor.before()
                const node = state.doc.nodeAt(pos)
                if (this.options.types.includes(node.type.name)) {
                  const parentNode = state.doc.nodeAt(pos - 1)
                  if (parentNode?.type.name === "listItem") {
                    pos--
                  }
                  tr = tr.setNodeAttribute(pos, "lineSpacing", space)
                }
                return true
              }
              state.doc.nodesBetween(from, to, (node, pos) => {
                if (this.options.types.includes(node.type.name)) {
                  const parentNode = state.doc.nodeAt(pos - 1)
                  if (parentNode?.type.name === "listItem") {
                    pos--
                  }
                  tr = tr.setNodeAttribute(pos, "lineSpacing", space)
                }

              })
              return true
            })
            .run()
        },
    }
  },
})

export default Spacing
