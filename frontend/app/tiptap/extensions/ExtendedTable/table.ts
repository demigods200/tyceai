import Table from "@tiptap/extension-table"
import { tableEditing } from "@tiptap/pm/tables"

import { columnResizing } from "./col-resize-plugin"
import { makeBorderAttr } from "./utils"

const TyceTable = Table.extend({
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
