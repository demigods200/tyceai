import { type Attributes, type Command, type RawCommands } from "@tiptap/core"
import { cellAround, CellSelection, TableMap } from "@tiptap/pm/tables"
import toHex from "colornames"

import { rgbToHex } from "@/lib/docx/utils"
import { makeBorderAttr } from "./utils"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tableCell: {
      /**
       * Unset cell background
       * @example editor.commands.unsetCellBackground()
       */
      unsetCellBackground: () => ReturnType
      /**
       * Set cell background
       * @example editor.commands.setCellBackground()
       */
      setCellBackground: (color: string) => ReturnType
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
      /**
       * Set border
       * @example editor.commands.setBorder()
       */
      setBorder: (side: "none" | "top" | "bottom" | "left" | "right" | "inner" | "outer" | "all") => ReturnType
    }
    tableHeader: {
      /**
       * Unset cell background
       * @example editor.commands.unsetCellBackground()
       */
      unsetCellBackground: () => ReturnType
      /**
       * Set cell background
       * @example editor.commands.setCellBackground()
       */
      setCellBackground: (color: string) => ReturnType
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
      /**
       * Set border
       * @example editor.commands.setBorder()
       */
      setBorder: (side: "none" | "top" | "bottom" | "left" | "right" | "inner" | "outer" | "all") => ReturnType
    }
  }
}

export const extendedAttrs: Attributes | {} = {
  background: {
    default: null,
    parseHTML(element) {
      let background = toHex(element.style.background) ?? element.style.background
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
      let color = toHex(element.style.color) ?? element.style.color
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
        let selection = state.selection
        if (!(selection instanceof CellSelection)) {
          const $cell = cellAround(state.selection.$anchor)
          if (!$cell) {
            return false
          }
          selection = CellSelection.create(state.doc, $cell.pos)
        }
        if (selection instanceof CellSelection) {
          const { $headCell, $anchorCell } = selection
          const table = $headCell.node(-1)
          const tablePos = $headCell.before(-1) + 1
          const tableMap = TableMap.get(table)

          const minRow = Math.min($headCell.index(2), $anchorCell.index(2))
          const maxRow = Math.max($headCell.index(2), $anchorCell.index(2))
          const minCol = Math.min($headCell.index(3), $anchorCell.index(3))
          const maxCol = Math.max($headCell.index(3), $anchorCell.index(3))

          const borders = ["borderTop", "borderBottom", "borderLeft", "borderRight"]
          for (let i = minRow; i <= maxRow; i++) {
            for (let j = minCol; j <= maxCol; j++) {
              const cellPos = tableMap.positionAt(i, j, table)
              const node = table.nodeAt(cellPos)!
              // apply attr to adjacent cells
              if (i === minRow) {
                // cells above first selected row
                const pos = tableMap.nextCell(cellPos, "vert", -1)
                if (pos) {
                  const { borderBottom: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
                  if (newBorder) {
                    newBorder[prop] = value
                    tr.setNodeAttribute(tablePos + pos, "borderBottom", newBorder)
                  }
                }
              }
              if (i === maxRow) {
                // cells below last selected row
                const pos = tableMap.nextCell(cellPos, "vert", 1)
                if (pos) {
                  const { borderTop: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
                  if (newBorder) {
                    newBorder[prop] = value
                    tr.setNodeAttribute(tablePos + pos, "borderTop", newBorder)
                  }
                }
              }
              if (j === minCol) {
                // cells before first selected col
                const pos = tableMap.nextCell(cellPos, "horiz", -1)
                if (pos) {
                  const { borderRight: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
                  if (newBorder) {
                    newBorder[prop] = value
                    tr.setNodeAttribute(tablePos + pos, "borderRight", newBorder)
                  }
                }
              }
              if (j === maxCol) {
                // cells after last selected col
                const pos = tableMap.nextCell(cellPos, "horiz", 1)
                if (pos) {
                  const { borderLeft: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
                  if (newBorder) {
                    newBorder[prop] = value
                    tr.setNodeAttribute(tablePos + pos, "borderLeft", newBorder)
                  }
                }
              }
              for (const border of borders) {
                const newBorder = structuredClone(node.attrs[border])
                if (newBorder) {
                  newBorder[prop] = value
                  tr.setNodeAttribute(tablePos + cellPos, border, newBorder)
                }
              }
            }
          }
        }
        return true
      })
      .run()
  }
}

export const extendedCommands = {
  unsetCellBackground:
    () =>
    ({ chain }) =>
      chain()
        .command(({ state, tr }) => {
          let selection = state.selection
          if (!(selection instanceof CellSelection)) {
            const $cell = cellAround(state.selection.$anchor)
            if (!$cell) {
              return false
            }
            selection = CellSelection.create(state.doc, $cell.pos)
          }
          if (selection instanceof CellSelection) {
            selection.forEachCell((_, pos) => {
              tr.setNodeAttribute(pos, "background", null)
            })
          }
          return true
        })
        .run(),
  setCellBackground:
    (background) =>
    ({ chain }) =>
      chain()
        .command(({ state, tr }) => {
          let selection = state.selection
          if (!(selection instanceof CellSelection)) {
            const $cell = cellAround(state.selection.$anchor)
            if (!$cell) {
              return false
            }
            selection = CellSelection.create(state.doc, $cell.pos)
          }
          if (selection instanceof CellSelection) {
            selection.forEachCell((_, pos) => {
              tr.setNodeAttribute(pos, "background", background)
            })
          }
          return true
        })
        .run(),
  setBorderStyle: (style) => tableBorderCommand("style", style),
  setBorderWidth: (width) => tableBorderCommand("width", width),
  setBorderColor: (color) => tableBorderCommand("color", color),
  setBorder:
    (side) =>
    ({ chain }) =>
      chain()
        .command(({ state, tr }) => {
          const defaultBorder = {
            width: 1,
            style: "solid",
            color: "#000000",
          }
          let selection = state.selection
          if (!(selection instanceof CellSelection)) {
            const $cell = cellAround(state.selection.$anchor)
            if (!$cell) {
              return false
            }
            selection = CellSelection.create(state.doc, $cell.pos)
          }
          if (selection instanceof CellSelection) {
            const { $headCell, $anchorCell } = selection
            const table = $headCell.node(-1)
            const tablePos = $headCell.before(-1) + 1
            const tableMap = TableMap.get(table)

            const minRow = Math.min($headCell.index(2), $anchorCell.index(2))
            const maxRow = Math.max($headCell.index(2), $anchorCell.index(2))
            const minCol = Math.min($headCell.index(3), $anchorCell.index(3))
            const maxCol = Math.max($headCell.index(3), $anchorCell.index(3))

            const borders = ["top", "bottom", "left", "right"]
            for (let i = minRow; i <= maxRow; i++) {
              for (let j = minCol; j <= maxCol; j++) {
                const cellPos = tableMap.positionAt(i, j, table)
                // apply attr to adjacent cells
                if (i === minRow) {
                  // cells above top selected row
                  const pos = tableMap.nextCell(cellPos, "vert", -1)
                  if (pos) {
                    const border = table.nodeAt(pos)!.attrs.borderBottom ?? defaultBorder
                    const newBorder = ["none", "inner", "bottom", "left", "right"].includes(side) ? null : border
                    tr.setNodeAttribute(tablePos + pos, "borderBottom", newBorder)
                  }
                }
                if (i === maxRow) {
                  // cells below bottom selected row
                  const pos = tableMap.nextCell(cellPos, "vert", 1)
                  if (pos) {
                    const border = table.nodeAt(pos)!.attrs.borderTop ?? defaultBorder
                    const newBorder = ["none", "inner", "top", "left", "right"].includes(side) ? null : border
                    tr.setNodeAttribute(tablePos + pos, "borderTop", newBorder)
                  }
                }
                if (j === minCol) {
                  // cells before first selected col
                  const pos = tableMap.nextCell(cellPos, "horiz", -1)
                  if (pos) {
                    const border = table.nodeAt(pos)!.attrs.borderRight ?? defaultBorder
                    const newBorder = ["none", "inner", "top", "bottom", "right"].includes(side) ? null : border
                    tr.setNodeAttribute(tablePos + pos, "borderRight", newBorder)
                  }
                }
                if (j === maxCol) {
                  // cells after last selected col
                  const pos = tableMap.nextCell(cellPos, "horiz", 1)
                  if (pos) {
                    const border = table.nodeAt(pos)!.attrs.borderLeft ?? defaultBorder
                    const newBorder = ["none", "inner", "top", "bottom", "left"].includes(side) ? null : border
                    tr.setNodeAttribute(tablePos + pos, "borderLeft", newBorder)
                  }
                }

                for (const borderSide of borders) {
                  const attrName = "border" + borderSide[0].toUpperCase() + borderSide.slice(1)
                  const border = table.nodeAt(cellPos)!.attrs[attrName] ?? defaultBorder
                  let newBorder = ["all", "inner"].includes(side) ? border : null
                  if (i === minRow && borderSide === "top") {
                    if (side === borderSide || side === "outer") {
                      newBorder = border
                    }
                    if (side === "inner") {
                      newBorder = null
                    }
                  }
                  if (i === maxRow && borderSide === "bottom") {
                    if (side === borderSide || side === "outer") {
                      newBorder = border
                    }
                    if (side === "inner") {
                      newBorder = null
                    }
                  }
                  if (j === minCol && borderSide === "left") {
                    if (side === borderSide || side === "outer") {
                      newBorder = border
                    }
                    if (side === "inner") {
                      newBorder = null
                    }
                  }
                  if (j === maxCol && borderSide === "right") {
                    if (side === borderSide || side === "outer") {
                      newBorder = border
                    }
                    if (side === "inner") {
                      newBorder = null
                    }
                  }
                  tr.setNodeAttribute(tablePos + cellPos, attrName, newBorder)
                }
              }
            }
          }
          return true
        })
        .run(),
} satisfies Partial<RawCommands>
