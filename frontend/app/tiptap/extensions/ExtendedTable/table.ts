import Table from "@tiptap/extension-table"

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
})

export default TyceTable
