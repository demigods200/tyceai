import TableCell from "@tiptap/extension-table-cell"

import { rgbToHex } from "@/lib/docx/utils"

const ExtendedTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      background: {
        default: null,
        parseHTML(element) {
          let background = element.style.background
          background = rgbToHex(background)
          return background || null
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
          let color = element.style.color
          color = rgbToHex(color)
          return color || null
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
