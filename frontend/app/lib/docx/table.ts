import { createColGroup } from "@tiptap/extension-table"
import { DOMSerializer, Node } from "@tiptap/pm/model"
import type { IBorderOptions } from "docx"
import type { DocxSerializerState } from "prosemirror-docx"

import { ptToTwips, pxToTwips } from "./utils"

function getBorder(attrs: Record<string, any>, side: "Top" | "Bottom" | "Left" | "Right"): IBorderOptions | undefined {
  const size = attrs[`border${side}`]?.width
  const style = attrs[`border${side}`]?.style
  const color = attrs[`border${side}`]?.color

  if (!size && !style && !color) {
    return { style: "none" }
  }

  return {
    size: size ? parseInt(size) * 8 : undefined,
    style: style === "solid" ? "single" : style,
    color: color ? (color === "auto" ? color : color) : "#000000",
  }
}

export function table(state: DocxSerializerState, node: Node, _parent: Node, _index: number) {
  const dom = DOMSerializer.renderSpec(document, createColGroup(node, 25).colgroup)
  const columnWidths = Array.from((dom.dom as HTMLElement).children).map((child) =>
    pxToTwips(parseInt((child as HTMLElement).style.width)),
  )

  state.table(node, {
    getCellOptions(cell) {
      const color = cell.attrs.color || undefined
      const fill = cell.attrs.background || undefined
      const width = cell.attrs.colwidth?.at(0) ?? undefined
      const verticalAlign = cell.attrs.verticalAlign || undefined

      return {
        children: state.children,
        shading: { color, fill, type: "clear" },
        width: { type: "dxa", size: pxToTwips(width) },
        verticalAlign: verticalAlign === "middle" ? "center" : verticalAlign,
        borders: {
          top: getBorder(cell.attrs, "Top"),
          bottom: getBorder(cell.attrs, "Bottom"),
          left: getBorder(cell.attrs, "Left"),
          right: getBorder(cell.attrs, "Right"),
        },
        margins: {
          marginUnitType: "dxa",
          // These are based on our editor.css
          // TODO: Make these configurable in ExtendedTableCell
          top: pxToTwips(4),
          bottom: pxToTwips(4),
          left: pxToTwips(4),
          right: pxToTwips(4),
        },
      }
    },
    tableOptions: {
      columnWidths,
      borders: { insideHorizontal: undefined, insideVertical: undefined },
      indent: { size: ptToTwips(node.attrs.leftIndent), type: "dxa" },
      width: { size: columnWidths.reduce((acc, x) => acc + x, 0) },
    },
  })
}
