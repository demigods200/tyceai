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
import { Node } from "@tiptap/pm/model"
import { type SuggestionId } from "node_modules/@handlewithcare/prosemirror-suggest-changes/dist/generateId"

import { getRangeByNodeId } from "../UniqueID/utils"
import { applySuggestions, revertSuggestion, revertSuggestions } from "./internal"
import { Deletion } from "./marks/deletion"
import { Insertion } from "./marks/insertion"
import { Modification } from "./marks/modification"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    aiChanges: {
      applyAiChange: (
        id: string,
        content: string,
        nodeId?: string,
        operation?: "insert" | "replace" | "delete",
      ) => ReturnType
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
      acceptAllChanges: (from: number, to?: number) => ReturnType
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

type ChangeMeta = { nodeId: string; range: Range }

type AIChangesStorage = { changes: Record<string, ChangeMeta | undefined> }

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
      applyAiChange:
        (id: string, content: string, nodeId?: string, operation?: "insert" | "replace" | "delete") =>
        ({ state, editor }) => {
          let result = false
          const meta = this.storage.changes[id]

          const node = createNodeFromContent(content, editor.schema)
          try {
            if (meta) {
              console.log('Processing %s call: applying %s on "%s" node', id, content, nodeId)
              editor.commands.disableTrackChanges()
              this.editor.commands.rejectAllChanges(meta.range.from, meta.range.to)
              editor.commands.enableTrackChanges()
              this.editor.commands.insertContentAt(meta.range.from, node)
              meta.range.to = meta.range.from + (node instanceof Node ? node.nodeSize : node.size)
              return result
            } else if (nodeId && operation) {
              console.log('Processing %s call: performing %s on "%s" node', id, operation, nodeId)
              const range = getRangeByNodeId(state, nodeId)
              if (!range) {
                console.log(`Cannot find node with id "${nodeId}"`)
                return false
              }
              if (operation === "insert") {
                range.from = range.to + 1
                this.editor.commands.insertContentAt(range.from, node)
              }
              if (operation === "replace") {
                this.editor.commands.insertContentAt(range, node)
              }
              if (operation === "delete") {
                this.editor.commands.deleteRange(range)
              }
              range.to = range.from + (node instanceof Node ? node.nodeSize : node.size)
              console.log("Range found %d-%d", range.from, range.to)
              this.storage.changes[id] = { nodeId, range }
            }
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
        ({ state, dispatch }) =>
          applySuggestions(from, to)(state, dispatch),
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
