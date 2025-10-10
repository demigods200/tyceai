import { getSchema } from "@tiptap/core"
import { createColGroup } from "@tiptap/extension-table"
import { DOMSerializer, Node } from "@tiptap/pm/model"
import {
  Document,
  SectionType,
  Tab,
  TextRun,
  type IBorderOptions,
  type IParagraphOptions,
  type IRunOptions,
} from "docx"
import {
  defaultMarks,
  defaultNodes,
  DocxSerializerState,
  type MarkSerializer,
  type NodeSerializer,
} from "prosemirror-docx"

import tiptapExtensions from "@/components/editor/tiptapExtension"
import { ExtendedDocxSerializerState } from "./state"
import { heading1, heading2, heading3, heading4, heading5, heading6 } from "./styles/heading"
import { createNumbering } from "./styles/numbering"
import { ptToTwips, pxToTwips } from "./utils"

function getBorder(attrs: Record<string, any>, side: "Top" | "Bottom" | "Left" | "Right"): IBorderOptions | undefined {
  const size = attrs[`border${side}`].width
  const style = attrs[`border${side}`].style
  const color = attrs[`border${side}`].color

  if (!size && !style && !color) {
    return
  }

  return {
    size: size ? parseInt(size) * 8 : undefined,
    style: style === "solid" ? "single" : style,
    color: color ? (color === "auto" ? color : color) : "#000000",
  }
}

function getParagraphOptions(node: Node, parent?: Node, defaultOptions: IParagraphOptions = {}): IParagraphOptions {
  let firstLineIndent = node.attrs.absoluteFirstLineIndent ?? node.attrs.firstLineIndent ?? undefined
  const leftIndent = node.attrs.absoluteLeftIndent ?? node.attrs.leftIndent ?? undefined
  const rightIndent = node.attrs.rightIndent ?? undefined
  const textAlign = node.attrs.textAlign === "justify" ? "both" : node.attrs.textAlign || undefined
  const fontSize: number =
    node.attrs.fontSize || (defaultOptions.run?.size && (defaultOptions.run.size as number) / 2) || 12
  let { lineSpacing, beforeSpacing, afterSpacing } = node.attrs

  if (node.type.name === "listItem" && firstLineIndent) {
    firstLineIndent -= leftIndent
  }

  if (Number.isNaN(fontSize * 2)) {
    console.error("Found NaN in fontSize: ", fontSize)
  }

  if (parent?.type.name === "listItem") {
    ;({ lineSpacing, beforeSpacing, afterSpacing } = parent.attrs)
  }

  return {
    numbering: defaultOptions.numbering,
    alignment: textAlign ?? defaultOptions.alignment,
    run: {
      color: node.attrs.color ?? defaultOptions.run?.color,
      font: node.attrs.fontFamily ?? defaultOptions.run?.font,
      size: fontSize * 2,
    },
    spacing: {
      line: (lineSpacing ? ptToTwips(lineSpacing * 12) : undefined) ?? defaultOptions.spacing?.line,
      before: (beforeSpacing ? ptToTwips(beforeSpacing) : undefined) ?? defaultOptions.spacing?.before,
      after: (afterSpacing ? ptToTwips(afterSpacing) : undefined) ?? defaultOptions.spacing?.after,
    },
    indent: {
      left: (leftIndent && ptToTwips(leftIndent)) ?? defaultOptions.indent?.left,
      right: (rightIndent && ptToTwips(rightIndent)) ?? defaultOptions.indent?.right,
      firstLine: defaultOptions.indent?.firstLine,
      hanging: defaultOptions.indent?.hanging,
      ...(firstLineIndent &&
        !defaultOptions.indent?.firstLine &&
        !defaultOptions.indent?.hanging &&
        (firstLineIndent > 0
          ? { firstLine: ptToTwips(firstLineIndent) }
          : {
              hanging: Math.abs(ptToTwips(firstLineIndent)),
            })),
    },
  }
}

function handleList(state: DocxSerializerState, node: Node, _parent: Node, _index: number) {
  if (node.attrs.type === "none") {
    // @ts-expect-error prosemirror-docx have wrong types
    state.currentNumbering = false
    return
  }

  if (!state.currentNumbering) {
    state.currentNumbering = { reference: node.attrs.id, level: 0 }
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
}

const nodeSerializer: NodeSerializer = {
  ...defaultNodes,
  heading(state, node, parent, index) {
    if (node.childCount > 0) {
      state.addParagraphOptions(getParagraphOptions(node))
    }
    if (state.nextParentParagraphOpts?.run && !state.nextRunOpts) {
      state.addRunOptions(state.nextParentParagraphOpts.run)
    }
    defaultNodes.heading(state, node, parent, index)
    state.nextRunOpts = undefined
  },
  image(state, node) {
    if (node.attrs.src.startsWith("data:image/")) {
      state.image(node.attrs.src)
    }
  },
  paragraph(state, node, parent, index) {
    if (parent.type.name === "listItem") {
      // prosemirror allows having multiple paragraphs in single list item
      // this is only possible while generating the document
      // in word that's is no possible because each list item is a paragraph itself
      // so we join the content and add hardBreak/newline in between
      const idx = parent.children.findIndex((n) => n.eq(node))
      if (idx > 0 && parent.child(idx - 1)?.type.name === "paragraph") {
        return
      }

      let joinedContent = node.content
      for (const child of parent.children.slice(idx + 1)) {
        if (child.type.name !== "paragraph") {
          break
        }
        const schema = getSchema(tiptapExtensions)
        joinedContent = joinedContent.addToEnd(Node.fromJSON(schema, { type: "hardBreak" }))
        joinedContent = joinedContent.addToEnd(Node.fromJSON(schema, { type: "hardBreak" }))
        joinedContent = joinedContent.append(child.content)
      }
      node = node.copy(joinedContent)
    }

    if (node.childCount > 0) {
      state.addParagraphOptions(getParagraphOptions(node, parent, state.nextParentParagraphOpts))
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
  orderedList: handleList,
  bulletList: handleList,
  listItem(state, node, parent, index) {
    state.addParagraphOptions(getParagraphOptions(node, parent, state.nextParentParagraphOpts))
    defaultNodes.list_item(state, node, parent, index)
  },
  hardBreak: (state, _node, parent, index) => {
    if (parent.children.length > 1 && index === parent.children.length - 1) {
      state.current.push(new TextRun({ break: (state.nextRunOpts?.break ?? 0) + 1 }))
      return
    }
    const opts = getParagraphOptions(parent, parent, state.nextParentParagraphOpts)
    state.addRunOptions({ break: (state.nextRunOpts?.break ?? 0) + 1, ...opts?.run })
  },
  horizontalRule: defaultNodes.horizontal_rule,
  table(state, node) {
    const dom = DOMSerializer.renderSpec(document, createColGroup(node, 25).colgroup)
    const columnWidths = Array.from((dom.dom as HTMLElement).children).map((child) =>
      pxToTwips(parseInt((child as HTMLElement).style.width)),
    )

    state.table(node, {
      getCellOptions(cell) {
        const color = cell.attrs.color || undefined
        const fill = cell.attrs.background || undefined
        const width = cell.attrs.colwidth?.at(0) ?? undefined

        return {
          children: state.children,
          shading: { color, fill, type: "clear" },
          width: { type: "dxa", size: pxToTwips(width) },
          verticalAlign: "center",
          borders: {
            top: getBorder(cell.attrs, "Top"),
            bottom: getBorder(cell.attrs, "Bottom"),
            left: getBorder(cell.attrs, "Left"),
            right: getBorder(cell.attrs, "Right"),
          },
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
      tableOptions: { width: { size: columnWidths.reduce((acc, x) => acc + x, 0) }, columnWidths },
    })
  },
  AIEdit(_state, _node) {
    // do not serialize ai edit
  },
  tab(state) {
    state.current.push(new Tab())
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
  const state = new ExtendedDocxSerializerState(nodeSerializer, markSerializer, {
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
    numbering: createNumbering(content),
    styles: {
      default: {
        document: {
          run: {
            size: 12 * 2,
          },
        },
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
