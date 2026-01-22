import { getAttributesFromExtensions, mergeAttributes } from "@tiptap/core"
import { TableView } from "@tiptap/extension-table"
import type { Node } from "@tiptap/pm/model"

import tiptapExtensions from "@/components/editor/tiptapExtension"
import type { CellAttrs } from "./col-resize-plugin"

export default class ExtendedTableView extends TableView {
  constructor(node: Node, defaultCellMinWidth: number) {
    super(node, defaultCellMinWidth)
    this.dom =
      (document.getElementById("tiptap-editor")?.firstElementChild as HTMLDivElement) || document.createElement("div")
    // this.dom.className = 'tableWrapper';
    this.table = document.createElement("table")
    this.table.style.setProperty("--default-cell-min-width", `${defaultCellMinWidth}px`)
    // this.colgroup = this.table.appendChild(document.createElement('colgroup'));
    updateColumnsOnResize(node, this.colgroup, this.table, defaultCellMinWidth)
    this.contentDOM = this.table as any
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

// This function is taken from
// https://github.com/ProseMirror/prosemirror-tables/blob/master/src/tableview.ts#L54
// Make table resizing behave like Google Docs or MS Word
/**
 * @public
 */
export function updateColumnsOnResize(
  node: Node,
  colgroup: HTMLTableColElement,
  table: HTMLTableElement,
  defaultCellMinWidth: number,
  overrideCol?: number,
  overrideValue?: number,
): void {
  let totalWidth = 0
  let fixedWidth = true
  let delta = 0
  let nextDOM = colgroup.firstChild as HTMLElement
  const row = node.firstChild
  if (!row) return

  for (let i = 0, col = 0; i < row.childCount; i++) {
    const { colspan, colwidth } = row.child(i).attrs as CellAttrs
    for (let j = 0; j < colspan; j++, col++) {
      const hasWidth = overrideCol == col ? overrideValue : colwidth && colwidth[j]
      const cssWidth = hasWidth ? hasWidth + "px" : ""
      totalWidth += hasWidth || defaultCellMinWidth
      if (!hasWidth) fixedWidth = false
      if (!nextDOM) {
        const col = document.createElement("col")
        col.style.width = cssWidth
        colgroup.appendChild(col)
      } else {
        // INFO: Modification start
        if (overrideCol === col - 1) {
          const width = parseFloat(nextDOM.style.width)
          const newValue = width + delta
          totalWidth += delta
          nextDOM.style.width = newValue + "px"
        } else if (nextDOM.style.width != cssWidth) {
          if (overrideCol === col) {
            delta = parseFloat(nextDOM.style.width) - (hasWidth ?? 0)
          }
          nextDOM.style.width = cssWidth
        }
        // INFO: Modification end
        nextDOM = nextDOM.nextSibling as HTMLElement
      }
    }
  }

  while (nextDOM) {
    const after = nextDOM.nextSibling
    nextDOM.parentNode?.removeChild(nextDOM)
    nextDOM = after as HTMLElement
  }

  if (fixedWidth) {
    table.style.width = totalWidth + "px"
    table.style.minWidth = ""
  } else {
    table.style.width = ""
    table.style.minWidth = totalWidth + "px"
  }
}
