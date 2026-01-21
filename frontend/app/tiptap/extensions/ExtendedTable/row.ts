import TableRow from "@tiptap/extension-table-row"
import type { Node } from "@tiptap/pm/model"

const TyceTableRow = TableRow.extend({
  addNodeView() {
    return ({ node }) => {
      const row = document.createElement("tr")
      row.style.display = "grid"

      const updateStyle = (node: Node) => {
        const newWidths = node.content.content.map((cell) => {
          if (["tableCell", "tableHeader"].includes(cell.type.name) && cell.attrs.colwidth) {
            const width = cell.attrs.colwidth.reduce((cur: number, acc: number) => cur + acc)
            return `${width}px`
          }
          return "1fr"
        })
        row.style.gridTemplateColumns = newWidths.join(" ")
        return true
      }

      updateStyle(node)

      return {
        dom: row,
        contentDOM: row,
        update: updateStyle,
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
