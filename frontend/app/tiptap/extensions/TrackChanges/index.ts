import {
  applySuggestion,
  applySuggestions,
  disableSuggestChanges,
  enableSuggestChanges,
  revertSuggestion,
  revertSuggestions,
  suggestChanges,
  toggleSuggestChanges,
} from "@handlewithcare/prosemirror-suggest-changes"
import { Extension, Mark, mergeAttributes } from "@tiptap/core"
import type { SuggestionId } from "node_modules/@handlewithcare/prosemirror-suggest-changes/dist/generateId"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    trackChanges: {
      /**
       * Toggle track changes
       * @example editor.commands.toggleTrackChanges()
       */
      toggleTrackChanges: () => ReturnType
      /**
       * Toggle track changes
       * @example editor.commands.enableTrackChanges()
       */
      enableTrackChanges: () => ReturnType
      /**
       * Toggle track changes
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
       * Accept all the changes
       * @example editor.commands.acceptChange()
       */
      acceptChange: (changeId: SuggestionId) => ReturnType
      /**
       * reject all the changes
       * @example editor.commands.rejectChange()
       */
      rejectChange: (changeId: SuggestionId) => ReturnType
    }
  }
}

// Deletion mark
export const Deletion = Mark.create({
  name: "deletion",
  inclusive: false,
  excludes: "insertion modification deletion",

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => JSON.parse(element.dataset.id!),
        renderHTML: (attrs) => ({ "data-id": JSON.stringify(attrs.id) }),
      },
      inline: {
        default: true,
        parseHTML: (element) => element.dataset.inline === "true",
        renderHTML: (attrs) => ({ "data-inline": String(attrs.inline) }),
      },
    }
  },

  parseHTML() {
    return [{ tag: "del" }]
  },

  renderHTML({ HTMLAttributes }) {
    return ["del", mergeAttributes(HTMLAttributes), 0]
  },
})

// Insertion mark
export const Insertion = Mark.create({
  name: "insertion",
  inclusive: false,
  excludes: "deletion modification insertion",

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => JSON.parse(element.dataset.id!),
        renderHTML: (attrs) => ({ "data-id": JSON.stringify(attrs.id) }),
      },
      inline: {
        default: true,
        parseHTML: (element) => element.dataset.inline === "true",
        renderHTML: (attrs) => ({ "data-inline": String(attrs.inline) }),
      },
    }
  },

  parseHTML() {
    return [{ tag: "ins" }]
  },

  renderHTML({ HTMLAttributes }) {
    return ["ins", mergeAttributes(HTMLAttributes), 0]
  },
})

// Modification mark
export const Modification = Mark.create({
  name: "modification",
  inclusive: false,
  excludes: "deletion insertion",

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => JSON.parse(element.dataset.id!),
        renderHTML: (attrs) => ({ "data-id": JSON.stringify(attrs.id) }),
      },
      type: {
        default: null,
        parseHTML: (element) => element.dataset.modType,
        renderHTML: (attrs) => ({ "data-mod-type": attrs.type }),
      },
      previousValue: {
        default: null,
        parseHTML: (element) => element.dataset.modPrevVal,
        renderHTML: (attrs) => ({ "data-mod-prev-val": JSON.stringify(attrs.previousValue) }),
      },
      newValue: {
        default: null,
        parseHTML: (element) => element.dataset.modNewVal,
        renderHTML: (attrs) => ({ "data-mod-new-val": JSON.stringify(attrs.newValue) }),
      },
    }
  },

  parseHTML() {
    return [{ tag: "span[data-type='modification']" }, { tag: "div[data-type='modification']" }]
  },

  renderHTML({ mark, HTMLAttributes }) {
    const tag = "div"
    return [tag, mergeAttributes({ "data-type": "modification" }, HTMLAttributes), 0]
  },
})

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
    }
  },
  addProseMirrorPlugins() {
    return [suggestChanges()]
  },
})
