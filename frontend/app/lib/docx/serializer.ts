import { Node } from "@tiptap/pm/model"
import { Document, SectionType, type IParagraphOptions, type IRunOptions } from "docx"
import {
  defaultMarks,
  defaultNodes,
  DocxSerializerState,
  type MarkSerializer,
  type NodeSerializer,
} from "prosemirror-docx"

import { heading1, heading2, heading3, heading4, heading5, heading6 } from "./styles/heading"
import { numbering } from "./styles/numbering"
import { ptToTwips, pxToTwips } from "./utils"

function getParagraphOptions(node: Node): IParagraphOptions {
  let firstLineIndent = node.attrs.absoluteFirstLineIndent
  const leftIndent = node.attrs.absoluteLeftIndent
  const rightIndent = node.attrs.rightIndent
  const textAlign = node.attrs.textAlign === "justify" ? "both" : node.attrs.textAlign || undefined
  const fontSize = (node.attrs.fontSize as number) || 12

  if (node.type.name === "listItem" && firstLineIndent) {
    firstLineIndent -= leftIndent
  }

  if (Number.isNaN(fontSize * 2)) {
    console.error("Found NaN in fontSize: ", fontSize)
  }

  return {
    alignment: textAlign,
    run: {
      color: node.attrs.color,
      font: node.attrs.fontFamily,
      size: fontSize * 2,
    },
    spacing: {
      line: node.attrs.lineSpacing && ptToTwips(node.attrs.lineSpacing * 12),
      before: node.attrs.lineSpacing && ptToTwips(node.attrs.beforeSpacing),
      after: node.attrs.afterSpacing && ptToTwips(node.attrs.afterSpacing),
    },
    indent: {
      left: leftIndent && ptToTwips(leftIndent),
      right: rightIndent && ptToTwips(rightIndent),
      ...(firstLineIndent &&
        (firstLineIndent > 0
          ? { firstLine: ptToTwips(firstLineIndent) }
          : {
              hanging: Math.abs(ptToTwips(firstLineIndent)),
            })),
    },
  }
}

const nodeSerializer: NodeSerializer = {
  ...defaultNodes,
  heading(state, node, parent, index) {
    if (node.childCount > 0) {
      state.addParagraphOptions(getParagraphOptions(node))
    }
    defaultNodes.heading(state, node, parent, index)
  },
  image(state, node) {
    if (node.attrs.src.startsWith("data:image/")) {
      state.image(node.attrs.src)
    }
  },
  paragraph(state, node, parent, index) {
    if (node.childCount > 0 && !state.currentNumbering) {
      state.addParagraphOptions(getParagraphOptions(node))
    }
    defaultNodes.paragraph(state, node, parent, index)
  },
  page(state, node) {
    state.renderContent(node)
  },
  promptField(state, node) {
    state.text(`[${node.attrs.field}]`)
    state.renderContent(node)
  },
  signature(state, node) {
    state.renderContent(node)
  },
  // TODO: Simplify the list implementation and allow different numbering formats in future
  orderedList(state, node) {
    if (!state.currentNumbering) {
      const nextId = "1/a/i"
      state.currentNumbering = { reference: nextId, level: 0 }
    } else {
      const { reference, level } = state.currentNumbering
      state.currentNumbering = { reference, level: level + 1 }
    }
    state.renderContent(node)
    if (state.currentNumbering.level === 0) {
      delete state.currentNumbering
    } else {
      const { reference, level } = state.currentNumbering
      state.currentNumbering = { reference, level: level - 1 }
    }
  },
  bulletList(state, node) {
    if (!state.currentNumbering) {
      const nextId = "●/○/■"
      state.currentNumbering = { reference: nextId, level: 0 }
    } else {
      const { reference, level } = state.currentNumbering
      state.currentNumbering = { reference, level: level + 1 }
    }
    state.renderContent(node)
    if (state.currentNumbering.level === 0) {
      delete state.currentNumbering
    } else {
      const { reference, level } = state.currentNumbering
      state.currentNumbering = { reference, level: level - 1 }
    }
  },
  listItem(state, node, parent, index) {
    state.addParagraphOptions(getParagraphOptions(node))
    defaultNodes.list_item(state, node, parent, index)
  },
  hardBreak: defaultNodes.hard_break,
  horizontalRule: defaultNodes.horizontal_rule,
  table(state, node) {
    state.table(node, {
      getCellOptions(cell) {
        const color = cell.attrs.color ?? undefined
        const fill = cell.attrs.background ?? undefined
        const width = cell.attrs.colwidth?.at(0) ?? undefined

        return {
          children: state.children,
          shading: { color, fill },
          width: { type: "dxa", size: pxToTwips(width) },
          verticalAlign: "center",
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
      tableOptions: { width: { size: "100%" } },
    })
  },
  AIEdit(_state, _node) {
    // do not serialize ai edit
  },
}

const markSerializer: MarkSerializer = {
  ...defaultMarks,
  textStyle(state, _node, mark): IRunOptions {
    const runOptions = state.nextParentParagraphOpts?.run ?? {}
    const color = mark.attrs.color ?? runOptions.color
    const font = mark.attrs.fontFamily ?? runOptions.font
    const fontSize = (mark.attrs.fontSize as number) || ((runOptions.size as number) ?? 0) / 2 || 12

    return {
      color,
      font,
      size: fontSize * 2,
    }
  },
}

export default function exportToDocx(content: Node) {
  const state = new DocxSerializerState(nodeSerializer, markSerializer, {
    getImageBuffer: (src) => {
      if (src.startsWith("data:image/")) {
        const base64Data = src.split(",")[1]
        return Buffer.from(base64Data, "base64")
      }
      throw new Error("URL images not supported")
    },
  })
  state.renderContent(content)
  const doc = new Document({
    footnotes: state.footnotes,
    numbering,
    styles: {
      default: {
        heading1,
        heading2,
        heading3,
        heading4,
        heading5,
        heading6,
      },
    },
    sections: [
      {
        properties: {
          type: SectionType.CONTINUOUS,
        },
        children: state.children,
      },
    ],
  })
  return doc
}
