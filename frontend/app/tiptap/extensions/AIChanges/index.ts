import { CssTypes, parse } from "@adobe/css-tools"
import {
  applySuggestion,
  disableSuggestChanges,
  enableSuggestChanges,
  selectSuggestion,
  suggestChanges,
  toggleSuggestChanges,
  withSuggestChanges,
} from "@handlewithcare/prosemirror-suggest-changes"
import { createNodeFromContent, Editor, elementFromString, Extension, getAttributesFromExtensions } from "@tiptap/core"
import { DOMParser, Node as PMNode } from "@tiptap/pm/model"
import { type SuggestionId } from "node_modules/@handlewithcare/prosemirror-suggest-changes/dist/generateId"

import { editSupported } from "@/components/editor/tiptapExtension"
import { cssSelectorToPos } from "@/lib/tiptap"
import { getRangeByNodeId } from "../UniqueID/utils"
import { applySuggestions, revertSuggestion, revertSuggestions } from "./internal"
import { Deletion } from "./marks/deletion"
import { Insertion } from "./marks/insertion"
import { Modification } from "./marks/modification"
import { acceptRejectPlugin } from "./plugin"
import { hasChangesInRange } from "./utils"

type PosRules = { pos: number[]; attr: string; value: string }

type Edit = {
  operation: "insert_after" | "replace" | "delete"
  node_id: string
  content?: string
  content_to_remove?: string
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    aiChanges: {
      applyEdit: (id: string, edit: Edit) => ReturnType
      applyContent: (
        id: string,
        nodeIds: string[],
        operation: "insert_after" | "replace" | "delete",
        content: string,
      ) => ReturnType
      applyStyle: (css: string) => ReturnType
      toggleTrackChanges: () => ReturnType
      enableTrackChanges: () => ReturnType
      disableTrackChanges: () => ReturnType
      acceptAllChanges: (from?: number, to?: number) => ReturnType
      rejectAllChanges: () => ReturnType
      rejectAllChangesInRange: (from?: number, to?: number) => ReturnType
      acceptChange: (changeId: SuggestionId) => ReturnType
      rejectChange: (changeId: SuggestionId, from?: number, to?: number) => ReturnType
      selectChange: (changeId: SuggestionId) => ReturnType
    }
  }
}

export type { Edit }

function createNodeFromHTML(editor: Editor, html: string, parentNode?: PMNode) {
  let node = html ? createNodeFromContent(html, editor.schema) : null

  if (parentNode?.type.name === "table") {
    // Surround tableRow markup with table tags to make it valid
    const parser = DOMParser.fromSchema(editor.schema)
    node = parser.parse(elementFromString(`<table>${html}</table>`).querySelector("tr") as Node, {
      topNode: parentNode,
    }).content
  }
  return node
}

export const AIChanges = Extension.create({
  name: "aiChanges",
  addExtensions() {
    return [Insertion, Deletion, Modification]
  },
  addCommands() {
    return {
      applyEdit:
        (id, edit) =>
        ({ editor, chain }) => {
          if (!edit) {
            console.log("No edit to apply")
            return false
          }

          console.log(`Processing ${id}: applying ${edit.operation} on node ${edit.node_id}`)

          const range = getRangeByNodeId(editor.state, edit.node_id)
          const $node = range && editor.state.doc.resolve(range.from)
          const node = createNodeFromHTML(editor, edit.content!, $node?.node())

          if (!editor.state.doc.textContent && edit.operation !== "delete") {
            // when editor is empty apply the edit to first paragraph
            const firstChild = editor.state.doc.firstChild
            if (!firstChild) {
              console.log("Performing operation on truly empty document")
              chain().setMeta("preventSave", true).insertContentAt(0, node).run()
              return true
            }

            const range = { from: 0, to: firstChild.nodeSize }
            console.log(`Performing replace on empty document, range: ${JSON.stringify(range)}`)
            chain().setMeta("preventSave", true).insertContentAt(range, node).run()
            return true
          }

          if (!range) {
            console.log(`Cannot find node with id "${edit.node_id}"`)
            return false
          }
          if (edit.operation === "insert_after") {
            if (node) {
              chain().setMeta("preventSave", true).insertContentAt(range.to, node).run()
              console.log(`Performed insert after at position ${range.to}`)
            }
          } else if (edit.operation === "replace") {
            if (node) {
              const hasPreviousSuggestions = hasChangesInRange(editor.state, range.from, range.to)
              if (hasPreviousSuggestions) {
                // If there are existing suggestions, delete them first, then insert new content
                chain().setMeta("preventSave", true).deleteRange(range).insertContentAt(range.from, node).run()
              } else {
                // No existing suggestions, proceed with normal replace
                chain().setMeta("preventSave", true).insertContentAt(range, node).run()
              }
              console.log(`Performed replace on range ${range.from}-${range.to}`)
            }
          } else if (edit.operation === "delete") {
            chain().setMeta("preventSave", true).deleteRange(range).run()
            console.log(`Performed delete on range ${range.from}-${range.to}`)
          }

          return true
        },
      applyStyle:
        (css: string) =>
        ({ editor, tr }) => {
          const ast = parse(css)
          const rules: Array<PosRules> = []
          const entries = getAttributesFromExtensions(editSupported)

          for (const rule of ast.stylesheet.rules) {
            if (rule.type !== CssTypes.rule) {
              continue
            }
            const pos = cssSelectorToPos(editor, rule.selectors).filter((x) => x !== undefined)
            for (const decl of rule.declarations) {
              if (decl.type !== CssTypes.declaration) {
                continue
              }

              // create dummy html element
              const dummyElement = document.createElement("div")
              // assign styles
              dummyElement.style = `${decl.property}: ${decl.value}`
              // try to parse it using extension attributes
              // this will return which attr matches the style
              const ext = entries.find((ext) => ext.attribute.parseHTML?.(dummyElement))

              if (!ext) {
                continue
              }

              rules.push({
                pos,
                attr: ext.name,
                value: ext.attribute.parseHTML?.(dummyElement),
              })
            }
          }

          tr.setMeta("preventSave", true)
          for (const rule of rules) {
            for (const p of rule.pos) {
              const node = editor.state.doc.nodeAt(p)
              if (node?.isText) {
                // skip text nodes for now. we need to set marks on them later
              } else {
                tr.setNodeAttribute(p, rule.attr, rule.value)
              }
            }
          }
          return true
        },
      toggleTrackChanges:
        () =>
        ({ state, dispatch }) =>
          toggleSuggestChanges(state, dispatch),
      enableTrackChanges:
        () =>
        ({ state, dispatch }) =>
          enableSuggestChanges(state, dispatch),
      disableTrackChanges:
        () =>
        ({ state, dispatch }) =>
          disableSuggestChanges(state, dispatch),
      acceptAllChanges:
        (from, to) =>
        ({ state, dispatch }) =>
          applySuggestions(from, to)(state, dispatch),
      rejectAllChanges:
        () =>
        ({ state, dispatch }) =>
          revertSuggestions()(state, dispatch),
      rejectAllChangesInRange:
        (from, to) =>
        ({ state, dispatch }) =>
          revertSuggestions(from, to)(state, dispatch),
      acceptChange:
        (changeId) =>
        ({ state, dispatch }) =>
          applySuggestion(changeId)(state, dispatch),
      rejectChange:
        (changeId, from, to) =>
        ({ state, dispatch }) =>
          revertSuggestion(changeId, from, to)(state, dispatch),
      selectChange:
        (changeId) =>
        ({ state, dispatch }) =>
          selectSuggestion(changeId)(state, dispatch),
    }
  },
  onCreate() {
    // @ts-expect-error tiptap doesn't expose dispatchTransaction
    const dispatch = this.editor.dispatchTransaction.bind(this.editor)
    this.editor.view.setProps({
      dispatchTransaction: withSuggestChanges(dispatch),
    })
  },
  addProseMirrorPlugins() {
    return [suggestChanges(), acceptRejectPlugin()]
  },
})
