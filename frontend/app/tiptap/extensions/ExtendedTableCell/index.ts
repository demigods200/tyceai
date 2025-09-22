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
      borderTop: {
        default: "1px solid black",
        parseHTML(element) {
          return element.style.borderTop || "1px solid black"
        },
        renderHTML({ borderTop }) {
          if (!borderTop) {
            return
          }

          return {
            style: `border-top: ${borderTop}`,
          }
        },
      },
      borderBottom: {
        default: "1px solid black",
        parseHTML(element) {
          return element.style.borderBottom || "1px solid black"
        },
        renderHTML({ borderBottom }) {
          if (!borderBottom) {
            return
          }

          return {
            style: `border-bottom: ${borderBottom}`,
          }
        },
      },
      borderLeft: {
        default: "1px solid black",
        parseHTML(element) {
          return element.style.borderLeft || "1px solid black"
        },
        renderHTML({ borderLeft }) {
          if (!borderLeft) {
            return
          }

          return {
            style: `border-left: ${borderLeft}`,
          }
        },
      },
      borderRight: {
        default: "1px solid black",
        parseHTML(element) {
          return element.style.borderRight || "1px solid black"
        },
        renderHTML({ borderRight }) {
          if (!borderRight) {
            return
          }

          return {
            style: `border-right: ${borderRight}`,
          }
        },
      },
    }
  },
})

export default ExtendedTableCell
