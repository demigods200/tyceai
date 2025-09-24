import { extendedAttrs } from "@/tiptap/extensions/ExtendedTable"
import TableCell from "@tiptap/extension-table-cell"

const ExtendedTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...extendedAttrs,
    }
  },
})

export default ExtendedTableCell
