import type { Attribute, Editor } from "@tiptap/core"
import { cellAround, CellSelection } from "@tiptap/pm/tables"

import { convertCSSUnits, parseColor } from "@/lib/docx/utils"
import { kebabize } from "@/lib/utils"

const BORDER_PROPS = ["Width", "Style", "Color"] as const

export function parseBorderProp(
  element: HTMLElement,
  side: "Top" | "Bottom" | "Left" | "Right" | "InsideH" | "InsideV",
  prop: (typeof BORDER_PROPS)[number],
  isTable = false,
) {
  let value: string | undefined = undefined
  if (isTable || side === "InsideH" || side === "InsideV") {
    const cssVarName = `--border-${kebabize(side)}`
    value = element.style.getPropertyValue(cssVarName)?.split(" ").at(BORDER_PROPS.indexOf(prop)) ?? undefined
  } else {
    value = element.style[`border${side}${prop}`]
    if (!value) {
      value = element.style[`border${side}`]?.split(" ").at(BORDER_PROPS.indexOf(prop))
    }
    if (!value) {
      value = element.style[`border${prop}`]
    }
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

export function makeBorderAttr(
  side: "Top" | "Right" | "Bottom" | "Left" | "InsideH" | "InsideV",
  isTable = false,
): Attribute {
  return {
    default: isTable
      ? {
          width: 1,
          style: "solid",
          color: "#000000",
        }
      : null,
    parseHTML(element: HTMLElement) {
      const width = parseBorderProp(element, side, "Width", isTable)
      const style = parseBorderProp(element, side, "Style", isTable)
      const color = parseBorderProp(element, side, "Color", isTable)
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
      if (!border) {
        return null
      }
      const prop = isTable ? `--border-${kebabize(side)}` : `border-${side.toLowerCase()}`

      let { width, style, color } = border
      if (style === "none" || width === 0) {
        return {
          style: `${prop}: none`,
        }
      }
      if (color === "auto") {
        color = "#000000"
      }
      return {
        style: `${prop}: ${width}pt ${style} ${color}`,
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
