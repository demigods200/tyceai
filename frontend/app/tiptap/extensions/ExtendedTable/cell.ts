import { extendedAttrs, extendedCommands } from "@/tiptap/extensions/ExtendedTable"
import { DEFAULT_MARGIN, DEFAULT_PAGE_WIDTH } from "@/tiptap/extensions/Page"
import TableCell from "@tiptap/extension-table-cell"
import { Plugin, Transaction } from "@tiptap/pm/state"
import { TableMap } from "@tiptap/pm/tables"

import { cmToPixels, convertCSSUnits, ptToPixels } from "@/lib/docx/utils"

const ExtendedTableCell = TableCell.extend({
  selectable: false,
  addAttributes() {
    return {
      ...this.parent?.(),
      ...extendedAttrs,
      colwidth: {
        default: null,
        parseHTML(element) {
          const colwidth = element.getAttribute("colwidth")
          if (!colwidth || colwidth.includes("%")) {
            return null
          }
          return colwidth.split(",").map((c) => convertCSSUnits(c, "px"))
        },
      },
      rowspan: {
        default: 1,
        renderHTML({ rowspan }) {
          if (!rowspan) {
            return {}
          }
          return { style: `grid-row: span ${rowspan}` }
        },
      },
    }
  },
  addCommands() {
    return extendedCommands
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transactions, _, newState) {
          if (!transactions.some((tr) => tr.docChanged)) {
            return
          }

          const tr = newState.tr
          addMissingColWidth(tr)
          if (tr.docChanged) {
            return tr
          }
        },
      }),
    ]
  },
})

function addMissingColWidth(tr: Transaction) {
  const pageWidth = tr.doc.attrs.pageWidth ?? DEFAULT_PAGE_WIDTH
  const marginLeft = tr.doc.attrs.marginLeft ?? DEFAULT_MARGIN
  const marginRight = tr.doc.attrs.marginRight ?? DEFAULT_MARGIN
  let width = cmToPixels(pageWidth - marginLeft - marginRight)

  tr.doc.descendants((node, pos, parent) => {
    if (node.type.name === "table") {
      if (parent && ["tableCell", "tableHeader"].includes(parent.type.name)) {
        // for table inside table cell calculate the max possible width
        width =
          parent.attrs.colwidth?.reduce((acc: number, x: number) => acc + x, 0) -
          ptToPixels(parent.attrs.marginLeft) -
          ptToPixels(parent.attrs.marginRight)
      }

      const tableMap = TableMap.get(node)
      const cellWidth = width / tableMap.width

      for (const cellPos of tableMap.map) {
        const cell = node.nodeAt(cellPos)
        if (!cell || cell.attrs.colwidth?.length) {
          continue
        }
        const colwidth = [cellWidth]
        for (let x = 1; x < cell.attrs.colspan; x++) {
          const nextCellPos = tableMap.nextCell(cellPos, "horiz", +1)
          if (!nextCellPos) {
            continue
          }
          const nextCell = node.nodeAt(nextCellPos)
          colwidth.push(...(nextCell?.attrs.colwidth ?? [cellWidth]))
        }

        tr.setNodeAttribute(pos + cellPos + 1, "colwidth", colwidth)
      }
    }
    return true
  })
}

export default ExtendedTableCell
