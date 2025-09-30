import { extendedAttrs, extendedCommands } from "@/tiptap/extensions/ExtendedTable"
import TableCell from "@tiptap/extension-table-cell"

const ExtendedTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...extendedAttrs,
    }
  },
  addCommands() {
    return extendedCommands
  },
})

export default ExtendedTableCell
