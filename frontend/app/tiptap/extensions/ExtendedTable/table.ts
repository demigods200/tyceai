import { mergeAttributes } from "@tiptap/core"
import { createColGroup, Table } from "@tiptap/extension-table"
import type { DOMOutputSpec } from "@tiptap/pm/model"
import { cellAround, CellSelection, tableEditing, TableMap } from "@tiptap/pm/tables"

import { cmToPixels, ptToPixels } from "@/lib/docx/utils"
import { columnResizing } from "./col-resize-plugin"
import { makeBorderAttr } from "./utils"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tyceTable: {
      distributeColumns: () => ReturnType
    }
  }
}
const TyceTable = Table.extend({
  content: "tableRow+",
  addAttributes() {
    const isTable = this.name === "table"
    return {
      borderTop: makeBorderAttr("Top", isTable),
      borderBottom: makeBorderAttr("Bottom", isTable),
      borderLeft: makeBorderAttr("Left", isTable),
      borderRight: makeBorderAttr("Right", isTable),
      borderInsideH: makeBorderAttr("InsideH", isTable),
      borderInsideV: makeBorderAttr("InsideV", isTable),
    }
  },
  addCommands() {
    return {
      ...this.parent?.(),
      distributeColumns:
        () =>
        ({ state, tr }) => {
          let selection = state.selection
          if (!(selection instanceof CellSelection)) {
            const $cell = cellAround(state.selection.$anchor)
            if (!$cell) {
              return false
            }
            selection = CellSelection.create(state.doc, $cell.pos)
          }
          if (!(selection instanceof CellSelection)) {
            return false
          }
          const { $headCell } = selection
          const node = $headCell.node(-1)
          const pos = $headCell.before(-1)
          const parent = $headCell.node(-2)

          // TODO: Unify this with the fixColWidth plugin
          const tableMap = TableMap.get(node)
          const { pageWidth, marginLeft, marginRight } = tr.doc.firstChild!.attrs
          let width = cmToPixels(pageWidth - marginLeft - marginRight)

          if (parent && ["tableCell", "tableHeader"].includes(parent.type.name)) {
            // for table inside table cell calculate the max possible width
            width =
              parent.attrs.colwidth.reduce((acc: number, x: number) => acc + x, 0) -
              ptToPixels(parent.attrs.marginLeft) -
              ptToPixels(parent.attrs.marginRight)
          }

          const cellWidth = width / tableMap.width

          for (const cellPos of tableMap.map) {
            const cell = node.nodeAt(cellPos)
            if (!cell) {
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
          return true
        },
    }
  },
  renderHTML({ HTMLAttributes: attrs }) {
    return ["table", mergeAttributes(this.options.HTMLAttributes, attrs, {}), 0]
  },
  addProseMirrorPlugins() {
    const isResizable = this.options.resizable && this.editor.isEditable

    return [
      ...(isResizable
        ? [
            columnResizing({
              handleWidth: this.options.handleWidth,
              cellMinWidth: this.options.cellMinWidth,
              defaultCellMinWidth: this.options.cellMinWidth,
              View: this.options.View,
              lastColumnResizable: this.options.lastColumnResizable,
            }),
          ]
        : []),
      tableEditing({
        allowTableNodeSelection: this.options.allowTableNodeSelection,
      }),
    ]
  },
})

export default TyceTable
