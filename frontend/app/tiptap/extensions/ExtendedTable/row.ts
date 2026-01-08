import TableRow from "@tiptap/extension-table-row"

const TyceTableRow = TableRow.extend({
  addNodeView() {
    return ({ node: rowNode }) => {
      const row = document.createElement("tr")
      const columnWidths = rowNode.content.content.map((cell) =>
        (cell.type.name === "tableCell" || cell.type.name === "tableHeader") && cell.attrs.colwidth
          ? `${cell.attrs.colwidth}px`
          : "1fr",
      )

      row.style.display = "grid"
      row.style.gridTemplateColumns = columnWidths.join(" ")
      row.style.gridTemplateColumns = rowNode.attrs.style

      const updateRowStyles = () => {
        const newWidths = rowNode.content.content.map((cell) =>
          (cell.type.name === "tableCell" || cell.type.name === "tableHeader") && cell.attrs.colwidth
            ? `${cell.attrs.colwidth}px`
            : "1fr",
        )
        row.style.gridTemplateColumns = newWidths.join(" ")
        row.style.gridTemplateColumns = rowNode.attrs.style
      }

      return {
        dom: row,
        contentDOM: row,
        update: () => {
          updateRowStyles()
          return true
        },
      }
    }
  },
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
