import { type Attributes, type Command, type RawCommands } from "@tiptap/core"
import { cellAround, CellSelection, TableMap } from "@tiptap/pm/tables"

import { convertCSSUnits, parseColor } from "@/lib/docx/utils"
import { makeBorderAttr } from "./utils"

type SpecialSide = "none" | "inner" | "outer" | "all"
type ActualSide = "top" | "bottom" | "left" | "right"
type Side = ActualSide | SpecialSide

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
      setBorder: (side: Side) => ReturnType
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
      setBorder: (side: Side) => ReturnType
    }
  }
}

export const extendedAttrs: Attributes | {} = {
  background: {
    default: null,
    parseHTML(element) {
      let background = parseColor(element.style.backgroundColor || element.style.background)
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
      let color = parseColor(element.style.color)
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
  verticalAlign: {
    default: "top",
    renderHTML: ({ verticalAlign }) => verticalAlign && { style: `vertical-align: ${verticalAlign}` },
    parseHTML: (element) => element.style.verticalAlign || "top",
  },
  marginTop: {
    default: 4,
    renderHTML: ({ marginTop }) => marginTop && { style: `padding-top: ${marginTop}pt` },
    parseHTML: (element) => element.style.paddingTop && convertCSSUnits(element.style.paddingTop, "pt"),
  },
  marginBottom: {
    default: 4,
    renderHTML: ({ marginBottom }) => marginBottom && { style: `padding-bottom: ${marginBottom}pt` },
    parseHTML: (element) => element.style.paddingBottom && convertCSSUnits(element.style.paddingBottom, "pt"),
  },
  marginLeft: {
    default: 4,
    renderHTML: ({ marginLeft }) => marginLeft && { style: `padding-left: ${marginLeft}pt` },
    parseHTML: (element) => element.style.paddingLeft && convertCSSUnits(element.style.paddingLeft, "pt"),
  },
  marginRight: {
    default: 4,
    renderHTML: ({ marginRight }) => marginRight && { style: `padding-right: ${marginRight}pt` },
    parseHTML: (element) => element.style.paddingRight && convertCSSUnits(element.style.paddingRight, "pt"),
  },
  borderTop: makeBorderAttr("Top"),
  borderBottom: makeBorderAttr("Bottom"),
  borderLeft: makeBorderAttr("Left"),
  borderRight: makeBorderAttr("Right"),
}

const borderSide = {
  top: "borderTop",
  bottom: "borderBottom",
  left: "borderLeft",
  right: "borderRight",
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
                  let { borderBottom: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
                  newBorder ??= structuredClone(table.attrs.borderTop)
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
                  let { borderTop: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
                  newBorder ??= structuredClone(table.attrs.borderBottom)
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
                  let { borderRight: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
                  newBorder ??= structuredClone(table.attrs.borderLeft)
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
                  let { borderLeft: newBorder } = structuredClone(table.nodeAt(pos)?.attrs) ?? {}
                  newBorder ??= structuredClone(table.attrs.borderRight)
                  if (newBorder) {
                    newBorder[prop] = value
                    tr.setNodeAttribute(tablePos + pos, "borderLeft", newBorder)
                  }
                }
              }
              for (const border of borders) {
                let newBorder = structuredClone(node.attrs[border])
                if (["borderTop", "borderBottom"].includes(border)) {
                  newBorder ??= structuredClone(table.attrs.borderInsideH)
                } else {
                  newBorder ??= structuredClone(table.attrs.borderInsideV)
                }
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

            function applyCellBorder(
              row: number,
              col: number,
              side: ActualSide,
              attr?: Record<string, any> | null, // null removes border, undefined toggles the border
            ) {
              // apply borders
              const pos = tableMap.positionAt(row, col, table)
              const cell = table.nodeAt(pos)
              const border = borderSide[side]
              if (attr) {
                attr = { ...cell?.attrs[border], ...attr }
              } else if (attr === undefined) {
                attr =
                  cell?.attrs[border] && cell?.attrs[border].width > 0 && cell?.attrs[border].style !== "none"
                    ? { ...cell?.attrs[border], width: 0 }
                    : { width: 1, style: "solid", color: "#000000" }
              }
              tr.setNodeAttribute(tablePos + pos, border, attr)

              // take care of applying adjacent borders
              const adjSide = (
                {
                  top: { axis: "vert", dir: -1, opp: "bottom" },
                  bottom: { axis: "vert", dir: 1, opp: "top" },
                  left: { axis: "horiz", dir: -1, opp: "right" },
                  right: { axis: "horiz", dir: 1, opp: "left" },
                } as const
              )[side]

              const adjPos = tableMap.nextCell(pos, adjSide.axis, adjSide.dir)
              if (adjPos) {
                const adjCell = table.nodeAt(adjPos)
                const adjBorder = borderSide[adjSide.opp]
                let adjAttr = null
                if (attr) {
                  adjAttr = { ...adjCell?.attrs[adjBorder], ...attr }
                } else if (attr === undefined) {
                  adjAttr = adjCell?.attrs[adjBorder]
                    ? { ...adjCell?.attrs[adjBorder], width: 0 }
                    : { width: 1, style: "solid", color: "#000000" }
                }
                tr.setNodeAttribute(tablePos + adjPos, adjBorder, adjAttr)
              }
              return attr
            }

            let attr
            if (side === "all" || side === "outer") {
              attr = { width: 1, style: "solid", color: "#000000" }
            }
            if (side === "none") {
              attr = { width: 0, style: "solid", color: "#000000" }
            }

            for (let i = minRow; i <= maxRow; i++) {
              for (let j = minCol; j <= maxCol; j++) {
                if (i === minRow && side === "top") {
                  applyCellBorder(i, j, "top", attr)
                }
                if (i === maxRow && side === "bottom") {
                  applyCellBorder(i, j, "bottom", attr)
                }
                if (j === minCol && side === "left") {
                  applyCellBorder(i, j, "left", attr)
                }
                if (j === maxCol && side === "right") {
                  applyCellBorder(i, j, "right", attr)
                }

                if (["inner", "outer", "all", "none"].includes(side)) {
                  for (const border in borderSide) {
                    if (["inner", "outer"].includes(side)) {
                      if (
                        (i === minRow && border === "top") ||
                        (i === maxRow && border === "bottom") ||
                        (j === minCol && border === "left") ||
                        (j === maxCol && border === "right")
                      ) {
                        if (side === "inner") {
                          attr = { width: 0, style: "solid", color: "#000000" }
                        } else {
                          attr = { width: 1, style: "solid", color: "#000000" }
                        }
                      } else {
                        if (side === "inner") {
                          attr = { width: 1, style: "solid", color: "#000000" }
                        } else {
                          attr = { width: 0, style: "solid", color: "#000000" }
                        }
                      }
                    }
                    applyCellBorder(i, j, border as ActualSide, attr)
                  }
                }
              }
            }
          }
          return true
        })
        .run(),
} satisfies Partial<RawCommands>
