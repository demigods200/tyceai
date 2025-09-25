import { extendedAttrs } from "@/tiptap/extensions/ExtendedTable"
import TableHeader from "@tiptap/extension-table-header"

const ExtendedTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...extendedAttrs,
    }
  },
})

export default ExtendedTableHeader
