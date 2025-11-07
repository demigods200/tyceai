import type { Attribute, Editor } from "@tiptap/core"
import { cellAround, CellSelection } from "@tiptap/pm/tables"

import { convertCSSUnits, parseColor } from "@/lib/docx/utils"

const BORDER_PROPS = ["Width", "Style", "Color"] as const

export function parseBorderProp(
  element: HTMLElement,
  side: "Top" | "Bottom" | "Left" | "Right",
  prop: (typeof BORDER_PROPS)[number],
) {
  let value: string | undefined = element.style[`border${side}${prop}`]
  if (!value) {
    value = element.style[`border${side}`]?.split(" ").at(BORDER_PROPS.indexOf(prop))
  }
  if (!value) {
    value = element.style.borderColor
  }
  if (!value) {
    value = element.style.border?.split(" ").at(BORDER_PROPS.indexOf(prop))
  }
  if (value) {
    if (prop === "Color") {
      return parseColor(value)
    }
    if (prop === "Width") {
      return convertCSSUnits(value, "pt")
    }
    return value
  }
}

export function makeBorderAttr(side: "Top" | "Right" | "Bottom" | "Left"): Attribute {
  return {
    default: {
      width: 1,
      style: "solid",
      color: "#000000",
    },
    parseHTML(element: HTMLElement) {
      const width = parseBorderProp(element, side, "Width")
      const style = parseBorderProp(element, side, "Style")
      const color = parseBorderProp(element, side, "Color")
      if (!width && !style && !color) {
        return null
      }

      return {
        width,
        style,
        color,
      }
    },
    renderHTML(attrs) {
      const border = attrs[`border${side}`]
      if (!border) return null

      let { width, style, color } = border
      if (style === "none" || width === 0) {
        return null
      }
      if (color === "auto") {
        color = "#000000"
      }
      return {
        style: `border-${side.toLowerCase()}: ${width}pt ${style} ${color}`,
      }
    },
  }
}

export function getAttrFromCellSelection<T>(editor: Editor | null, getter: (attrs?: any) => T[]): T | null {
  if (!editor) {
    return null
  }
  let values = new Set()
  let selection = editor.state.selection
  if (!(selection instanceof CellSelection)) {
    const $cell = cellAround(selection.$anchor)
    if (!$cell) {
      return null
    }
    selection = CellSelection.create(editor.state.doc, $cell.pos)
  }
  if (selection instanceof CellSelection) {
    selection.forEachCell((node) => {
      values = values.union(new Set(getter(node.attrs)))
    })
  }
  if (values.size > 1) {
    return null
  }
  return [...values.values()][0] as T
}
