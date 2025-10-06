import {
  applySuggestion,
  applySuggestions,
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
import { revertSuggestion, revertSuggestions } from "./internal"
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
      acceptAllChanges: () => ReturnType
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
              this.editor.commands.rejectAllChanges(meta.range.from, meta.range.to)
              this.editor.commands.insertContentAt(meta.range.from, node)
              meta.range.to = meta.range.from + (node instanceof Node ? node.nodeSize : node.size)
              return result
            } else if (nodeId && operation) {
              const range = getRangeByNodeId(state, nodeId)
              if (!range) {
                console.log(`Cannot find node with id "${nodeId}"`)
                return false
              }
              if (operation === "insert") {
                this.editor.commands.insertContentAt(range.to + 1, node)
              }
              if (operation === "replace") {
                this.editor.commands.insertContentAt(range, node)
              }
              if (operation === "delete") {
                this.editor.commands.deleteRange(range)
              }
              range.to = range.from + (node instanceof Node ? node.nodeSize : node.size)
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
        () =>
        ({ state, dispatch }) =>
          applySuggestions(state, dispatch),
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
