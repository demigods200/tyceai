import { Node } from "@tiptap/pm/model"
import { Document, SectionType } from "docx"
import { defaultMarks, defaultNodes, DocxSerializerState } from "prosemirror-docx"

import { heading1, heading2, heading3, heading4, heading5, heading6 } from "./styles/heading"
import { numbering } from "./styles/numbering"
import { ptToTwips } from "./utils"

/**
 * @param {Node} node
 * @returns {import("docx").IParagraphOptions}
 */
function getParagraphOptions(node) {
  const firstLineIndent = node.attrs.absoluteFirstLineIndent || node.attrs.firstLineIndent
  const leftIndent = node.attrs.absoluteLeftIndent || node.attrs.leftIndent
  const rightIndent = node.attrs.absoluteRightIndent || node.attrs.rightIndent
  const textAlign = node.attrs.textAlign === "justify" ? "both" : node.attrs.textAlign || undefined

  return {
    alignment: textAlign,
    run: {
      color: node.attrs.color,
      font: node.attrs.fontFamily,
      size: node.attrs.fontSize && node.attrs.fontSize * 2,
    },
    spacing: {
      line: ptToTwips(node.attrs.lineSpacing * 12),
      before: ptToTwips(node.attrs.beforeSpacing),
      after: ptToTwips(node.attrs.afterSpacing),
    },
    indent: {
      left: leftIndent && ptToTwips(leftIndent),
      right: rightIndent && ptToTwips(rightIndent),
      ...(firstLineIndent && firstLineIndent > 0
        ? { firstLine: ptToTwips(firstLineIndent) }
        : {
            hanging: Math.abs(ptToTwips(firstLineIndent)),
          }),
    },
  }
}

/** @type {import("prosemirror-docx").NodeSerializer} */
const nodeSerializer = {
  ...defaultNodes,
  heading(state, node) {
    if (node.childCount > 0) {
      state.addParagraphOptions(getParagraphOptions(node))
    }
    defaultNodes.heading(state, node)
  },
  image(state, node) {
    if (node.attrs.src.startsWith("data:image/")) {
      state.image(node.attrs.src)
    }
  },
  paragraph(state, node) {
    if (node.childCount > 0) {
      state.addParagraphOptions(getParagraphOptions(node))
    }
    defaultNodes.paragraph(state, node)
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
  listItem(state, node) {
    state.addParagraphOptions(getParagraphOptions(node))
    defaultNodes.list_item(state, node)
  },
  hardBreak: defaultNodes.hard_break,
  horizontalRule: defaultNodes.horizontal_rule,
  table(state, node) {
    state.table(node, { tableOptions: { width: { size: "100%" } } })
  },
}

/** @type {import("prosemirror-docx").MarkSerializer} */
const markSerializer = {
  ...defaultMarks,
  textStyle(state, node, mark) {
    mark.attrs.color ||= undefined
    mark.attrs.fontFamily ||= undefined
    mark.attrs.fontSize ||= 12
    return {
      color: mark.attrs.color,
      font: mark.attrs.fontFamily,
      size: mark.attrs.fontSize && mark.attrs.fontSize * 2,
    }
  },
}

export default function docxSerializer(content) {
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
        document,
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
