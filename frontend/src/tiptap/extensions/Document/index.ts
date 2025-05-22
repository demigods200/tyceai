import Document from "@tiptap/extension-document"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    document: {
      /**
       * Add spacing before and after paragraph
       * @example editor.commands.setMarkAndAttr()
       */
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setTextStyleAndAttr: (attrs: Record<string, any>) => ReturnType
      /**
       * Add line spacing
       * @example editor.commands.unsetMarkAndAttr()
       */
      unsetTextStyleAndAttr: (attrs: string[]) => ReturnType
    }
  }
}

const CustomDocument = Document.extend({
  addNodeView() {
    return null
  },
  content: "page+",
  topNode: true,
  selectable: false,

  addCommands() {
    return {
      setTextStyleAndAttr(attrs) {
        return ({ chain }) => {
          return chain()
            .command(({ state, tr, chain }) => {
              let { from, to } = state.selection
              state.doc.nodesBetween(from, to, (node, pos) => {
                if (pos < from - 1 || pos + node.nodeSize > to + 1) {
                  return
                }

                const types = ["textStyle", "paragraph", "heading", "listItem"]
                if (types.includes(node.type.name)) {
                  const parentNode = state.doc.nodeAt(pos - 1)
                  if (parentNode?.type.name === "listItem") {
                    pos--
                  }
                  for (const [key, val] of Object.entries(attrs)) {
                    tr.setNodeAttribute(pos, key, val)
                  }
                }
              })

              return chain().setMark("textStyle", attrs).run()
            })
            .run()
        }
      },
      unsetTextStyleAndAttr(attrs) {
        return ({ chain }) => {
          return chain()
            .command(({ state, tr, chain }) => {
              let { from, to } = state.selection
              state.doc.nodesBetween(from, to, (node, pos) => {
                if (pos < from - 1 || pos + node.nodeSize > to + 1) {
                  return
                }

                const types = ["textStyle", "paragraph", "heading", "listItem"]
                if (types.includes(node.type.name)) {
                  const parentNode = state.doc.nodeAt(pos - 1)
                  if (parentNode?.type.name === "listItem") {
                    pos--
                  }
                  for (const key of attrs) {
                    tr.setNodeAttribute(pos, key, null)
                  }
                }
              })
              return chain()
                .setMark("textStyle", Object.fromEntries(attrs.map((k) => [k, null])))
                .removeEmptyTextStyle()
                .run()
            })
            .run()
        }
      },
    }
  },
})

export default CustomDocument
