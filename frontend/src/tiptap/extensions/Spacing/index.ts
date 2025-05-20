import { Plugin } from "@tiptap/pm/state"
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
      types: ["textStyle"],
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
        types: this.options.types,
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
          },
        },
      },
    ]
  },
  addCommands() {
    return {
      setSpacing:
        ({ before, after } = {}) =>
        ({ tr, state, dispatch }) => {
          let resolvedPos = state.selection.$anchor
          if (resolvedPos.pos === 0) {
            return
          }

          let parentPos = resolvedPos.before()
          if (resolvedPos.node(resolvedPos.depth - 1)?.type.name === "listItem") {
            parentPos = resolvedPos.before(resolvedPos.depth - 1)
          }

          if (before !== undefined) {
            tr = tr.setNodeAttribute(parentPos, "beforeSpacing", before)
          }
          if (after !== undefined) {
            tr = tr.setNodeAttribute(parentPos, "afterSpacing", after)
          }
          return dispatch(tr)
        },
      setLineSpacing:
        (space) =>
        ({ tr, state, dispatch }) => {
          let resolvedPos = state.selection.$anchor
          if (resolvedPos.pos === 0) {
            return
          }

          let parentPos = resolvedPos.before()
          if (resolvedPos.node(resolvedPos.depth - 1)?.type.name === "listItem") {
            parentPos = resolvedPos.before(resolvedPos.depth - 1)
          }

          tr = tr.setNodeAttribute(parentPos, "lineSpacing", space)
          return dispatch(tr)
        },
    }
  },
})

export default Spacing
