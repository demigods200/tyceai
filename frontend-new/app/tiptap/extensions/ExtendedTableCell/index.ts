import TableCell from "@tiptap/extension-table-cell"

const ExtendedTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      background: {
        default: null,
        parseHTML(element) {
          return element.style.background
        },
        renderHTML(attributes) {
          if (!attributes.background) {
            return
          }
          return {
            style: `background: ${attributes.background}`,
          }
        },
      },
      color: {
        default: null,
        parseHTML(element) {
          return element.style.color
        },
        renderHTML(attributes) {
          if (!attributes.color) {
            return
          }
          return {
            style: `color: ${attributes.color}`,
          }
        },
      },
    }
  },
})

export default ExtendedTableCell
