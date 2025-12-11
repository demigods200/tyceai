import { getSchema } from "@tiptap/core"
import { Node } from "@tiptap/pm/model"
import { Document, ImageRun, SectionType, Tab, TextRun, type IParagraphOptions, type IRunOptions } from "docx"
import {
  defaultAsyncNodes,
  defaultMarks,
  DocxSerializerStateAsync,
  type MarkSerializer,
  type NodeSerializerAsync,
} from "prosemirror-docx"
import type { ImageType } from "prosemirror-docx/dist/types/serializer"

import tiptapExtensions from "@/components/editor/tiptapExtension"
import apiClient from "../ky"
import { ExtendedDocxSerializerState } from "./state"
import { heading1, heading2, heading3, heading4, heading5, heading6 } from "./styles/heading"
import { createNumbering } from "./styles/numbering"
import { table } from "./table"
import { cmToTwips, ptToTwips } from "./utils"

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

async function handleList(state: DocxSerializerStateAsync, node: Node, _parent: Node, _index: number) {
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
  await state.renderContent(node)
  if (state.currentNumbering.level === 0) {
    delete state.currentNumbering
  } else {
    const { reference, level } = state.currentNumbering
    state.currentNumbering = { reference, level: level - 1 }
  }
}

const nodeSerializer: NodeSerializerAsync = {
  ...defaultAsyncNodes,
  async heading(state, node, parent, index) {
    if (node.childCount > 0) {
      state.addParagraphOptions(getParagraphOptions(node))
    }
    if (state.nextParentParagraphOpts?.run && !state.nextRunOpts) {
      state.addRunOptions(state.nextParentParagraphOpts.run)
    }
    await defaultAsyncNodes.heading(state, node, parent, index)
    state.nextRunOpts = undefined
  },
  async image(state, node) {
    const response = await apiClient
      .post(`document/image-url`, { json: { keys: [node.attrs.key] } })
      .json<Record<string, string>>()
    const ext = URL.parse(response[node.attrs.key])?.pathname.split(".").at(-1)
    // TODO: prosemirror-docx (docx.js) doesn't support crop for images.
    await state.image(response[node.attrs.key], undefined, undefined, undefined, ext as ImageType)
  },
  async paragraph(state, node, parent, index) {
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
    await defaultAsyncNodes.paragraph(state, node, parent, index)
  },
  async page(state, node) {
    await state.renderContent(node)
  },
  async promptField(state, node) {
    state.text(`[${node.attrs.field}]`)
    await state.renderContent(node)
  },
  async signature(state, node) {
    await state.renderContent(node)
  },
  orderedList: handleList,
  bulletList: handleList,
  async listItem(state, node, parent, index) {
    state.addParagraphOptions(getParagraphOptions(node, parent, state.nextParentParagraphOpts))
    await defaultAsyncNodes.list_item(state, node, parent, index)
  },
  async hardBreak(state, _node, parent, index) {
    if (parent.children.length > 1 && index === parent.children.length - 1) {
      state.current.push(new TextRun({ break: (state.nextRunOpts?.break ?? 0) + 1 }))
      return
    }
    const opts = getParagraphOptions(parent, parent, state.nextParentParagraphOpts)
    state.addRunOptions({ break: (state.nextRunOpts?.break ?? 0) + 1, ...opts?.run })
  },
  horizontalRule: defaultAsyncNodes.horizontal_rule,
  table,
  async AIEdit(_state, _node) {
    // do not serialize ai edit
  },
  async tab(state) {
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

export default async function exportToDocx(content: Node) {
  const state = new ExtendedDocxSerializerState(nodeSerializer, markSerializer, {
    async getImageBuffer(src) {
      const arrayBuffer = await fetch(src).then((res) => res.arrayBuffer())
      return new Uint8Array(arrayBuffer)
    },
  })
  await state.renderContent(content)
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
          page: {
            size: {
              height: cmToTwips(content.firstChild?.attrs.pageHeight),
              width: cmToTwips(content.firstChild?.attrs.pageWidth),
            },
            margin: {
              top: cmToTwips(content.firstChild?.attrs.marginTop),
              bottom: cmToTwips(content.firstChild?.attrs.marginBottom),
              left: cmToTwips(content.firstChild?.attrs.marginLeft),
              right: cmToTwips(content.firstChild?.attrs.marginRight),
            },
          },
        },
        children: state.children,
      },
    ],
  })
  return doc
}
