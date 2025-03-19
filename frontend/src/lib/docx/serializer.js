import { Document, SectionType } from "docx"
import { defaultMarks, defaultNodes, DocxSerializerState } from "prosemirror-docx"

import { heading1, heading2, heading3, heading4, heading5, heading6 } from "./styles/heading"
import { numbering } from "./styles/numbering"
import { pxToTwips } from "./utils"

/** @type {import("prosemirror-docx").NodeSerializer} */
const nodeSerializer = {
  ...defaultNodes,
  heading(state, node) {
    if (node.childCount > 0) {
      state.addParagraphOptions({
        alignment: node.attrs.textAlign === "justify" ? "both" : node.attrs.textAlign || undefined,
        indent: {
          left: node.attrs.leftIndent || undefined,
          right: node.attrs.rightIndent || undefined,
          // HACK?: this produces expected result with hanging and firstline indentation idk how ?-?
          // ...(node.attrs.firstLineIndent > 0
          //   ? { firstLine: node.attrs.firstLineIndent || undefined }
          //   : {
          //     hanging: Math.abs(node.attrs.firstLineIndent) || undefined,
          //   }),
        },
      })
    }
    defaultNodes.heading(state, node)
  },
  image(state, node) {
    if (node.attrs.src.startsWith("data:image/")) {
      state.image(node.attrs.src)
    }
  },
  paragraph(state, node) {
    const leftIndent = state.nextParentParagraphOpts?.indent.left ?? 0
    const rightIndent = state.nextParentParagraphOpts?.indent.right ?? 0
    if (node.childCount > 0) {
      state.addParagraphOptions({
        alignment: node.attrs.textAlign === "justify" ? "both" : node.attrs.textAlign || undefined, // word uses "both" instead of justify
        indent: {
          left: leftIndent + pxToTwips(node.attrs.leftIndent),
          right: rightIndent + pxToTwips(node.attrs.rightIndent),
        },
      })
    }
    defaultNodes.paragraph(state, node)
    state.addParagraphOptions({
      indent: {
        left: leftIndent,
        right: rightIndent,
      },
    })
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
    const leftIndent = state.nextParentParagraphOpts?.indent.left ?? 0
    const rightIndent = state.nextParentParagraphOpts?.indent.right ?? 0
    state.addParagraphOptions({
      indent: {
        left: leftIndent + pxToTwips(node.attrs.leftIndent),
        right: rightIndent + pxToTwips(node.attrs.rightIndent),
      },
    })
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
    state.addParagraphOptions({
      indent: {
        left: leftIndent,
        right: rightIndent,
      },
    })
  },
  bulletList(state, node) {
    const leftIndent = state.nextParentParagraphOpts?.indent.left ?? 0
    const rightIndent = state.nextParentParagraphOpts?.indent.right ?? 0
    state.addParagraphOptions({
      indent: {
        left: leftIndent + pxToTwips(node.attrs.leftIndent),
        right: rightIndent + pxToTwips(node.attrs.rightIndent),
      },
    })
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
    state.addParagraphOptions({
      indent: {
        left: leftIndent,
        right: rightIndent,
      },
    })
  },
  listItem(state, node) {
    const leftIndent = state.nextParentParagraphOpts?.indent.left ?? 0
    const rightIndent = state.nextParentParagraphOpts?.indent.right ?? 0
    state.addParagraphOptions({
      indent: {
        left: leftIndent + pxToTwips(node.attrs.leftIndent),
        right: rightIndent + pxToTwips(node.attrs.rightIndent),
      },
    })
    defaultNodes.list_item(state, node)
    state.addParagraphOptions({
      indent: {
        left: leftIndent,
        right: rightIndent,
      },
    })
  },
  hardBreak: defaultNodes.hard_break,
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
    mark.attrs.fontSize ||= undefined
    return {
      color: mark.attrs.color,
      font: mark.attrs.fontFamily,
      size: mark.attrs.fontSize && `${mark.attrs.fontSize}pt`,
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
