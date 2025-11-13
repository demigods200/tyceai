import TableRow from "@tiptap/extension-table-row"

const TyceTableRow = TableRow.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      height: {
        default: null,
        parseHTML: (element) => parseInt(element.style.height),
        renderHTML: ({ height }) => height && { style: `height: ${height}px` },
      },
    }
  },
})

export default TyceTableRow
