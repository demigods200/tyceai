import { createColGroup } from "@tiptap/extension-table"
import { DOMSerializer, Node } from "@tiptap/pm/model"
import type { IBorderOptions } from "docx"
import type { DocxSerializerStateAsync } from "prosemirror-docx"

import { ptToTwips, pxToTwips } from "./utils"

function getBorder(
  attrs: Record<string, any>,
  side: "Top" | "Bottom" | "Left" | "Right" | "InsideH" | "InsideV",
): IBorderOptions | undefined {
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

function getMargin(attrs: Record<string, any>, side: "Top" | "Bottom" | "Left" | "Right") {
  const margin = attrs[`margin${side}`]
  if (!margin) {
    return undefined
  }
  return ptToTwips(margin)
}

export async function table(state: DocxSerializerStateAsync, node: Node, _parent: Node, _index: number) {
  const dom = DOMSerializer.renderSpec(document, createColGroup(node, 25).colgroup)
  const columnWidths = Array.from((dom.dom as HTMLElement).children).map((child) =>
    pxToTwips(parseInt((child as HTMLElement).style.width)),
  )

  await state.table(node, {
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
          top: getMargin(cell.attrs, "Top"),
          bottom: getMargin(cell.attrs, "Bottom"),
          left: getMargin(cell.attrs, "Left"),
          right: getMargin(cell.attrs, "Right"),
        },
      }
    },
    getRowOptions(row) {
      return {
        height: {
          rule: "atLeast",
          value: pxToTwips(row.attrs.height),
        },
      }
    },
    tableOptions: {
      columnWidths,
      borders: {
        top: getBorder(node.attrs, "Top"),
        bottom: getBorder(node.attrs, "Bottom"),
        left: getBorder(node.attrs, "Left"),
        right: getBorder(node.attrs, "Right"),
        insideHorizontal: getBorder(node.attrs, "InsideH"),
        insideVertical: getBorder(node.attrs, "InsideV"),
      },
      indent: { size: ptToTwips(node.attrs.leftIndent), type: "dxa" },
      width: { size: 0, type: "auto" },
    },
  })
}
