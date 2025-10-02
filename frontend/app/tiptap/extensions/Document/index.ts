import Document from "@tiptap/extension-document"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    document: {
      /**
       * Set styling attributes
       * @example editor.commands.setTextStyleAndAttr({ fontSize: 10 })
       */
      setTextStyleAndAttr: (attrs: Record<string, any>) => ReturnType
      /**
       * Unset styling attributes
       * @example editor.commands.unsetTextStyleAndAttr(["fontSize"])
       */
      unsetTextStyleAndAttr: (attrs: string[]) => ReturnType
    }
  }
}

const CustomDocument = Document.extend({
  content: "page+",
  topNode: true,
  selectable: false,

  marks: "insertion deletion modification",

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

                const types = ["textStyle", "paragraph", "heading"]
                if (types.includes(node.type.name)) {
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

                const types = ["textStyle", "paragraph", "heading"]
                if (types.includes(node.type.name)) {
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
