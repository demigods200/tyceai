import type { Node } from "@tiptap/pm/model"
import { Extension } from "@tiptap/react"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columns: {
      /**
       * Add spacing before and after paragraph
       * @example editor.commands.setColumns()
       */
      setColumns: (column: number) => ReturnType
    }
  }
}

const Columns = Extension.create({
  name: "columns",

  addOptions() {
    return {
      types: ["paragraph", "heading", "listItem"],
    }
  },

  parseHTML() {
    return [
      {
        style: "columnCount",
      },
    ]
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          columnCount: {
            default: null,
            parseHTML: (element) => element.style.columnCount,
            renderHTML: ({ columnCount }) => columnCount && { style: `columnCount: ${columnCount}` },
            keepOnSplit: true,
          },
        },
      },
    ]
  },
  addCommands() {
    return {
      setColumns:
        (columns) =>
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
                  tr = tr.setNodeAttribute(pos, "columnCount", columns)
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

export default Columns
