import {
  applySuggestion,
  applySuggestions,
  disableSuggestChanges,
  enableSuggestChanges,
  revertSuggestion,
  revertSuggestions,
  selectSuggestion,
  suggestChanges,
  toggleSuggestChanges,
  withSuggestChanges,
} from "@handlewithcare/prosemirror-suggest-changes"
import { Extension } from "@tiptap/core"
import {
  generateNextNumberId,
  type SuggestionId,
} from "node_modules/@handlewithcare/prosemirror-suggest-changes/dist/generateId"

import { Deletion } from "./marks/deletion"
import { Insertion } from "./marks/insertion"
import { Modification } from "./marks/modification"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    trackChanges: {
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
      rejectAllChanges: () => ReturnType
      /**
       * Accept change by changeId
       * @example editor.commands.acceptChange()
       */
      acceptChange: (changeId: SuggestionId) => ReturnType
      /**
       * reject change by changeId
       * @example editor.commands.rejectChange()
       */
      rejectChange: (changeId: SuggestionId) => ReturnType
      /**
       * select change
       * @example editor.commands.selectChange()
       */
      selectChange: (changeId: SuggestionId) => ReturnType
    }
  }
}

export const TrackChanges = Extension.create({
  name: "trackChanges",
  addExtensions() {
    return [Insertion, Deletion, Modification]
  },
  addCommands() {
    return {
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
        () =>
        ({ state, dispatch }) =>
          revertSuggestions(state, dispatch),
      acceptChange:
        (changeId) =>
        ({ state, dispatch }) =>
          applySuggestion(changeId)(state, dispatch),
      rejectChange:
        (changeId) =>
        ({ state, dispatch }) =>
          revertSuggestion(changeId)(state, dispatch),
      selectChange:
        (changeId) =>
        ({ state, dispatch }) =>
          selectSuggestion(changeId)(state, dispatch),
    }
  },
  onCreate() {
    this.editor.view.setProps({
      dispatchTransaction(tr) {
        withSuggestChanges(undefined, function (schema, doc) {
          const id = tr.getMeta("suggestionId") ?? generateNextNumberId(schema, doc)
          console.log("from plugin", { id })
          tr.setMeta("suggestionId", null)
          return id
        }).call(this, tr)
      },
    })
  },
  addProseMirrorPlugins() {
    return [suggestChanges()]
  },
})
