import { type Attributes, type Command, type RawCommands } from "@tiptap/core"
import { cellAround, CellSelection, TableMap } from "@tiptap/pm/tables"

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
        let selection = state.selection
        if (!(selection instanceof CellSelection)) {
          const $cell = cellAround(state.selection.$anchor)
          if (!$cell) {
            return false
          }
          selection = CellSelection.create(state.doc, $cell.pos)
        }
        if (selection instanceof CellSelection) {
          const { $headCell } = selection
          const table = $headCell.node(-1)
          const tablePos = $headCell.before(-1) + 1
          const tableMap = TableMap.get(table)
          selection.forEachCell((node, pos) => {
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
          }
          return true
        })
        .run(),
} satisfies Partial<RawCommands>
