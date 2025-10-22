import { getAttributesFromExtensions, mergeAttributes } from "@tiptap/core"
import { TableView } from "@tiptap/extension-table"
import type { Node } from "@tiptap/pm/model"

import tiptapExtensions from "@/components/editor/tiptapExtension"

export default class ExtendedTableView extends TableView {
  constructor(node: Node, defaultCellMinWidth: number) {
    super(node, defaultCellMinWidth)
    this.updateTableAttrs(node.attrs)
  }

  update(node: Node): boolean {
    this.updateTableAttrs(node.attrs)
    return super.update(node)
  }

  updateTableAttrs(attrs: Record<string, any>) {
    const entries = getAttributesFromExtensions(tiptapExtensions).filter((attr) => attr.type === "table")
    let htmlAttrs: Record<string, any> = { style: this.table.getAttribute("style") }
    for (const entry of entries) {
      const attr = entry.attribute.renderHTML?.(attrs)
      if (!attr) {
        continue
      }
      htmlAttrs = mergeAttributes(htmlAttrs, attr)
    }
    for (const key in htmlAttrs) {
      this.table.setAttribute(key, htmlAttrs[key])
    }
  }
}
