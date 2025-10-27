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

export const AIChanges = Extension.create({
  name: "aiChanges",
  addExtensions() {
    return [Insertion, Deletion, Modification]
  },
  addCommands() {
    return {
      applyContent:
        (id, nodeIds, operation, content) =>
        ({ state, editor }) => {
          const node = createNodeFromContent(content, editor.schema)

          if (!state.doc.textContent) {
            // when editor is empty apply the edit to first paragraph
            const firstParagraph = state.doc.nodeAt(1)!
            operation = "replace"
            console.log(`Processing ${id} call: performing ${operation} on empty document`)
            const range = { from: 1, to: 1 + firstParagraph.nodeSize }
            this.editor.chain().setMeta("preventSave", true).insertContentAt(range, node).run()
            return true
          }

          const ranges: Range[] = []
          for (const nodeId of nodeIds) {
            const range = getRangeByNodeId(state, nodeId)
            if (!range) {
              console.log(`Cannot find node with id "${nodeId}"`)
              return false
            }
            ranges.push(range)
          }

          if (ranges.length === 0) {
            console.log("No valid ranges found")
            return false
          }

          document.getElementById(nodeIds.at(0)!)?.scrollIntoView({ behavior: "smooth", block: "center" })
          console.log(`Processing ${id} call: performing ${operation} on ${nodeIds.length} node(s)`)

          if (operation === "insert_after") {
            // For insert_after, only use the first (and only) node_id
            const range = ranges[0]
            this.editor.chain().setMeta("preventSave", true).insertContentAt(range.to, node).run()
            console.log(`Performed insert after at position ${range.to}`)
          } else if (operation === "replace") {
            // For replace, get the combined range from first to last node
            const firstRange = ranges[0]
            const lastRange = ranges[ranges.length - 1]
            const combinedRange = { from: firstRange.from, to: lastRange.to }

            const hasPreviousSuggestions = hasChangesInRange(state, combinedRange.from, combinedRange.to)
            if (hasPreviousSuggestions) {
              // If there are existing suggestions, delete them first, then insert new content
              this.editor
                .chain()
                .setMeta("preventSave", true)
                .deleteRange(combinedRange)
                .insertContentAt(combinedRange.from, node)
                .run()
            } else {
              // No existing suggestions, proceed with normal replace
              this.editor.chain().setMeta("preventSave", true).insertContentAt(combinedRange, node).run()
            }
            console.log(`Performed replace on range ${combinedRange.from}-${combinedRange.to}`)
          } else if (operation === "delete") {
            // For delete, get the combined range from first to last node
            const firstRange = ranges[0]
            const lastRange = ranges[ranges.length - 1]
            const combinedRange = { from: firstRange.from, to: lastRange.to }

            this.editor.chain().setMeta("preventSave", true).deleteRange(combinedRange).run()
            console.log(`Performed delete on range ${combinedRange.from}-${combinedRange.to}`)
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
