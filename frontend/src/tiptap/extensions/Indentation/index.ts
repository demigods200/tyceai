import { Extension } from "@tiptap/react"

function applyIndent(tr, pos, { leftIndent, rightIndent, computedLeftIndent, computedRightIndent }) {
  if (leftIndent !== undefined) {
    tr = tr.setNodeAttribute(pos, "leftIndent", leftIndent)
  }

  if (rightIndent !== undefined) {
    tr = tr.setNodeAttribute(pos, "rightIndent", rightIndent)
  }

  tr = tr.setNodeAttribute(pos, "computedRightIndent", computedRightIndent)
  tr = tr.setNodeAttribute(pos, "computedLeftIndent", computedLeftIndent)
  return tr
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    indentation: {
      /**
       * Add spacing before and after paragraph
       * @example editor.commands.setFontSize()
       */
      setIndent: (options: { rightIndent: number; leftIndent: number }) => ReturnType
      /**
       * Add line spacing
       * @example editor.commands.unsetFontSize()
       */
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
        style: "padding-inline-start",
      },
      {
        style: "padding-inline-end",
      },
    ]
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          // firstLineIndent: {
          //   default: 0,
          //   parseHTML: (element) =>
          //     Number(element.style.getPropertyValue("--first-line-indent").replace("in", "")) * 1440,
          //   renderHTML: (attributes) => {
          //     if (!attributes.firstLineIndent) {
          //       return {}
          //     }
          //
          //     return {
          //       style: `--first-line-indent: ${attributes.firstLineIndent / 1440}in`, // these are in twips and 1440 twip = 1inch
          //     }
          //   },
          // },
          computedRightIndent: {
            default: 10,
            renderHTML() {
              return {}
            },
          },
          rightIndent: {
            default: 10,
            parseHTML: (element) => {
              return parseInt(element.style.paddingInlineEnd)
            },
            renderHTML: (attributes) => {
              if (!attributes.rightIndent) {
                return {}
              }

              return {
                style: `padding-inline-end: ${attributes.rightIndent}px`, // these are in twips and 1440 twip = 1inch
              }
            },
          },
          computedLeftIndent: {
            default: 10,
            renderHTML() {
              return {}
            },
          },
          leftIndent: {
            default: 10,
            parseHTML: (element) => parseInt(element.style.paddingInlineStart),
            renderHTML: (attributes) => {
              if (!attributes.leftIndent) {
                return {}
              }

              return {
                style: `padding-inline-start: ${attributes.leftIndent}px`, // these are in twips and 1440 twip = 1inch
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
            .command(({ tr, state, dispatch }) => {
              let resolvedPos = state.selection.$from
              if (resolvedPos.pos === 0) {
                return
              }
              let parentPos = resolvedPos.before()
              const { leftIndent, rightIndent } = options

              let computedRightIndent = 0
              let computedLeftIndent = 0

              for (let depth = resolvedPos.depth; depth > 1; depth--) {
                computedLeftIndent += resolvedPos.node(depth)?.attrs?.leftIndent ?? 0
                computedRightIndent += resolvedPos.node(depth)?.attrs?.rightIndent ?? 0
              }

              tr = applyIndent(tr, parentPos, { leftIndent, rightIndent, computedLeftIndent, computedRightIndent })
              if (resolvedPos.node(resolvedPos.depth - 1)?.type.name === "listItem") {
                parentPos = resolvedPos.before(resolvedPos.depth - 1)
                tr = applyIndent(tr, parentPos, { leftIndent, rightIndent, computedLeftIndent, computedRightIndent })
              }
              return dispatch(tr)
            })
            .run()
        }
      },
    }
  },
})

export default Indentation
