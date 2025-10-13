import {
  applySuggestion,
  disableSuggestChanges,
  enableSuggestChanges,
  selectSuggestion,
  suggestChanges,
  toggleSuggestChanges,
  withSuggestChanges,
} from "@handlewithcare/prosemirror-suggest-changes"
import { createNodeFromContent, Extension, type Range } from "@tiptap/core"
import { type SuggestionId } from "node_modules/@handlewithcare/prosemirror-suggest-changes/dist/generateId"

import { getRangeByNodeId } from "../UniqueID/utils"
import { applySuggestions, revertSuggestion, revertSuggestions } from "./internal"
import { Deletion } from "./marks/deletion"
import { Insertion } from "./marks/insertion"
import { Modification } from "./marks/modification"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    aiChanges: {
      applyAiChange: (id: string, content: string) => ReturnType
      setAIChangeAttr: (id: string, nodeId: string, operation: "insert" | "replace" | "delete") => ReturnType
      /**
       * Toggle track changes
       * @example editor.commands.toggleTrackChanges()
       */
      toggleTrackChanges: () => ReturnType
      /**
       * Enable track changes
       * @example editor.commands.enableTrackChanges()
       */
      enableTrackChanges: () => ReturnType
      /**
       * Disable track changes
       * @example editor.commands.disableTrackChanges()
       */
      disableTrackChanges: () => ReturnType
      /**
       * Accept all the changes
       * @example editor.commands.acceptAllChanges()
       */
      acceptAllChanges: (from?: number, to?: number) => ReturnType
      /**
       * reject all the changes
       * @example editor.commands.rejectAllChanges()
       */
      rejectAllChanges: (from?: number, to?: number) => ReturnType
      /**
       * Accept change by changeId
       * @example editor.commands.acceptChange()
       */
      acceptChange: (changeId: SuggestionId) => ReturnType
      /**
       * reject change by changeId
       * @example editor.commands.rejectChange()
       */
      rejectChange: (changeId: SuggestionId, from?: number, to?: number) => ReturnType
      /**
       * select change
       * @example editor.commands.selectChange()
       */
      selectChange: (changeId: SuggestionId) => ReturnType
    }
  }
}

export type ChangeMeta = { nodeId: string; operation: "insert" | "replace" | "delete"; range?: Range }

export type AIChangesStorage = { changes: Record<string, ChangeMeta> }

declare module "@tiptap/core" {
  interface ExtensionStorage {
    aiChanges: AIChangesStorage
  }
}

export const TrackChanges = Extension.create<any, AIChangesStorage>({
  name: "aiChanges",
  addExtensions() {
    return [Insertion, Deletion, Modification]
  },
  addStorage() {
    return { changes: {} }
  },
  addCommands() {
    return {
      setAIChangeAttr: (id: string, nodeId: string, operation: "insert" | "replace" | "delete") => () => {
        this.storage.changes[id] = { nodeId, operation }
        return true
      },
      applyAiChange:
        (id: string, content: string) =>
        ({ state, editor }) => {
          const meta = this.storage.changes[id]
          if (!meta) {
            return false
          }

          const node = createNodeFromContent(content, editor.schema)

          try {
            console.log('Processing %s call: performing %s on "%s" node', id, meta.operation, meta.nodeId)
            const range = getRangeByNodeId(state, meta.nodeId)
            if (!range) {
              console.log(`Cannot find node with id "${meta.nodeId}"`)
              return false
            }
            if (meta.operation === "insert") {
              this.editor.commands.rejectAllChanges(range.to)
              this.editor.commands.insertContentAt(range.to, node)
            }
            if (meta.operation === "replace") {
              this.editor.commands.rejectAllChanges(range.from, range.to)
              this.editor.commands.insertContentAt(range, node)
            }
            if (meta.operation === "delete") {
              this.editor.commands.rejectAllChanges(range.from, range.to)
              this.editor.commands.deleteRange(range)
            }
            meta.range = range
            console.log(`Performed edit on range ${range.from}-${range.to}`)
          } catch (e) {
            if (!(e instanceof RangeError)) {
              throw e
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
        ({ state, dispatch }) => {
          const result = applySuggestions(from, to)(state, dispatch)
          this.storage.changes = {}
          return result
        },
      rejectAllChanges:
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
    this.editor.view.setProps({
      dispatchTransaction: withSuggestChanges(),
    })
  },
  addProseMirrorPlugins() {
    return [suggestChanges()]
  },
})
