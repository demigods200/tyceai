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
import { createNodeFromContent, Extension, getAttributesFromExtensions, type Range } from "@tiptap/core"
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

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    aiChanges: {
      applyContent: (
        id: string,
        nodeId: string,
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

export const AIChanges = Extension.create({
  name: "aiChanges",
  addExtensions() {
    return [Insertion, Deletion, Modification]
  },
  addCommands() {
    return {
      applyContent:
        (id, nodeId, operation, content) =>
        ({ state, editor }) => {
          const node = createNodeFromContent(content, editor.schema)
          let range: Range | null
          if (!state.doc.textContent) {
            // when editor is empty apply the edit to first paragraph
            const firstParagraph = state.doc.nodeAt(1)!
            operation = "replace"
            console.log(`Processing ${id} call: performing ${operation} on empty document`)
            range = { from: 1, to: 1 + firstParagraph.nodeSize }
          } else {
            console.log(`Processing ${id} call: performing ${operation} on "${nodeId}" node`)
            // get node range by id
            range = getRangeByNodeId(state, nodeId)
          }

          if (!range) {
            console.log(`Cannot find node with id "${nodeId}"`)
            return false
          }

          if (operation === "insert_after") {
            range.from = range.to
          }

          if (operation === "insert_after") {
            this.editor.chain().setMeta("preventSave", true).insertContentAt(range.to, node).run()
          }
          const hasPreviousSuggestions = hasChangesInRange(state, range.from, range.to)
          if (operation === "replace") {
            if (hasPreviousSuggestions) {
              // If there are existing suggestions, reject them first, then insert new content
              this.editor.chain().setMeta("preventSave", true).rejectAllChangesInRange(range.from, range.to).run()
              this.editor.chain().setMeta("preventSave", true).insertContentAt(range.from, node).run()
            } else {
              // No existing suggestions, proceed with normal replace
              this.editor.chain().setMeta("preventSave", true).insertContentAt(range, node).run()
            }
          }
          if (operation === "delete") {
            if (hasPreviousSuggestions) {
              this.editor.chain().setMeta("preventSave", true).rejectAllChangesInRange(range.from, range.to).run()
            } else {
              this.editor.chain().setMeta("preventSave", true).deleteRange(range).run()
            }
          }

          console.log(`Performed edit on range ${range.from}-${range.to}`)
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
