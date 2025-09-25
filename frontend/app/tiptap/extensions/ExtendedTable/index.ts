import { type Attribute, type Attributes, type Command, type RawCommands } from "@tiptap/core"
import { CellSelection, TableMap } from "@tiptap/pm/tables"

import { convertCSSUnits, rgbToHex } from "@/lib/docx/utils"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tableCell: {
      /**
       * Set border style
       * @example editor.commands.setBorderStyle()
       */
      setBorderStyle: (style: "solid" | "dashed" | "dotted" | "double") => ReturnType
      /**
       * Set border width
       * @example editor.commands.setBorderWidth()
       */
      setBorderWidth: (width: number) => ReturnType
      /**
       * Set border color
       * @example editor.commands.setBorderColor()
       */
      setBorderColor: (color: string) => ReturnType
    }
    tableHeader: {
      /**
       * Set border style
       * @example editor.commands.setBorderStyle()
       */
      setBorderStyle: (style: "solid" | "dashed" | "dotted" | "double") => ReturnType
      /**
       * Set border width
       * @example editor.commands.setBorderWidth()
       */
      setBorderWidth: (width: number) => ReturnType
      /**
       * Set border color
       * @example editor.commands.setBorderColor()
       */
      setBorderColor: (color: string) => ReturnType
    }
  }
}

const BORDER_PROPS = ["Width", "Style", "Color"] as const

function parseBorderProp(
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
      return rgbToHex(value)
    }
    if (prop === "Width") {
      return convertCSSUnits(value, "pt")
    }
    return value
  }
}

function makeBorderAttr(side: "Top" | "Right" | "Bottom" | "Left"): Attribute {
  return {
    default: {
      width: 1,
      style: "solid",
      color: "#000000",
    },
    parseHTML(element: HTMLElement) {
      return {
        width: parseBorderProp(element, side, "Width"),
        style: parseBorderProp(element, side, "Style"),
        color: parseBorderProp(element, side, "Color"),
      }
    },
    renderHTML(attrs) {
      const border = attrs[`border${side}`]
      if (!border) return null

      const { width, style, color } = border
      return {
        style: `border-${side.toLowerCase()}: ${width}pt ${style} ${color}`,
      }
    },
  }
}

export const extendedAttrs: Attributes | {} = {
  background: {
    default: null,
    parseHTML(element) {
      let background = element.style.background
      background = rgbToHex(background)
      return background || null
    },
    renderHTML(attributes) {
      if (!attributes.background) {
        return
      }
      return {
        style: `background: ${attributes.background}`,
      }
    },
  },
  color: {
    default: null,
    parseHTML(element) {
      let color = element.style.color
      color = rgbToHex(color)
      return color || null
    },
    renderHTML(attributes) {
      if (!attributes.color) {
        return
      }
      return {
        style: `color: ${attributes.color}`,
      }
    },
  },
  borderTop: makeBorderAttr("Top"),
  borderBottom: makeBorderAttr("Bottom"),
  borderLeft: makeBorderAttr("Left"),
  borderRight: makeBorderAttr("Right"),
}

function tableBorderCommand(prop: "style" | "width" | "color", value: any): Command {
  return ({ chain }) => {
    return chain()
      .command(({ state, tr }) => {
        if (state.selection instanceof CellSelection) {
          const { $headCell } = state.selection
          const table = $headCell.node($headCell.depth - 1)
          const tablePos = $headCell.before($headCell.depth - 1) + 1
          const tableMap = TableMap.get(table)
          state.selection.forEachCell((node, pos) => {
            const borders = ["borderTop", "borderBottom", "borderLeft", "borderRight"]
            const $pos = state.doc.resolve(pos)
            const row = $pos.index(2)
            const col = $pos.index(3)
            if (row + 1 < $pos.node($pos.depth - 1).children.length) {
              // Row Below Selection
              const pos = tableMap.positionAt(row + 1, col, table)
              const { borderTop: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
              newBorder[prop] = value
              tr.setNodeAttribute(tablePos + pos, "borderTop", newBorder)
            }
            if (row - 1 >= 0) {
              // Row Above Selection
              const pos = tableMap.positionAt(row - 1, col, table)
              const { borderBottom: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
              newBorder[prop] = value
              tr.setNodeAttribute(tablePos + pos, "borderBottom", newBorder)
            }
            if (col + 1 < $pos.node($pos.depth).children.length) {
              // Column After Selection
              const pos = tableMap.positionAt(row, col + 1, table)
              const { borderLeft: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
              newBorder[prop] = value
              tr.setNodeAttribute(tablePos + pos, "borderLeft", newBorder)
            }
            if (col - 1 >= 0) {
              // Column Before Selection
              const pos = tableMap.positionAt(row, col - 1, table)
              const { borderRight: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
              newBorder[prop] = value
              tr.setNodeAttribute(tablePos + pos, "borderRight", newBorder)
            }
            for (const border of borders) {
              const newBorder = structuredClone(node.attrs[border])
              newBorder[prop] = value
              tr.setNodeAttribute(pos, border, newBorder)
            }
          })
        }
        return true
      })
      .run()
  }
}

export const extendedCommands = {
  setBorderStyle: (style) => tableBorderCommand("style", style),
  setBorderWidth: (width) => tableBorderCommand("width", width),
  setBorderColor: (color) => tableBorderCommand("color", color),
} satisfies Partial<RawCommands>
