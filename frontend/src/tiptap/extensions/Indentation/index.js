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
              // throw new Error(element.style)
              return (
                parseInt(element.style.paddingInlineEnd) || // when you copy paste the content from google docs it's in px. 1px = 15twips
                parseInt(element.style.getPropertyValue("--right-indent")) // when you parse it from css variable it's in inches. 1in = 1440 twips
              )
            },
            renderHTML: (attributes) => {
              if (!attributes.rightIndent) {
                return {}
              }

              return {
                style: `--right-indent: ${attributes.rightIndent}px`, // these are in twips and 1440 twip = 1inch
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
            parseHTML: (element) =>
              parseInt(element.style.paddingInlineStart) || parseInt(element.style.getPropertyValue("--left-indent")),
            renderHTML: (attributes) => {
              if (!attributes.leftIndent) {
                return {}
              }

              return {
                style: `--left-indent: ${attributes.leftIndent}px`, // these are in twips and 1440 twip = 1inch
              }
            },
          },
        },
      },
    ]
  },
  addCommands() {
    return {
      /** @returns {import("@tiptap/core").Command} */
      setIndent:
        (options) =>
          ({ tr, state, dispatch }) => {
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
          },
    }
  },
})

export default Indentation
