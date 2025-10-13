import { Extension } from "@tiptap/core"
import { findNext, findPrev, replaceAll, replaceCurrent, search, SearchQuery, setSearchState } from "prosemirror-search"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    findReplace: {
      setSearchQuery: (query: ConstructorParameters<typeof SearchQuery>[0]) => ReturnType
      showSearch: () => ReturnType
      hideSearch: () => ReturnType
      findNext: () => ReturnType
      findPrev: () => ReturnType
      replace: () => ReturnType
      replaceAll: () => ReturnType
    }
  }
}

type FindReplaceStorage = { showSearch: boolean }

declare module "@tiptap/core" {
  interface ExtensionStorage {
    findReplace: FindReplaceStorage
  }
}

export const FindReplace = Extension.create<any, FindReplaceStorage>({
  name: "findReplace",
  addStorage() {
    return {
      showSearch: false,
    }
  },
  addCommands() {
    return {
      setSearchQuery:
        (query) =>
        ({ tr, dispatch }) => {
          dispatch?.(setSearchState(tr, new SearchQuery(query)))
          return true
        },
      showSearch: () => () => {
        this.storage.showSearch = true
        return true
      },
      hideSearch: () => () => {
        this.storage.showSearch = false
        return true
      },
      findNext:
        () =>
        ({ state, dispatch, view }) =>
          findNext(state, dispatch, view),
      findPrev:
        () =>
        ({ state, dispatch, view }) =>
          findPrev(state, dispatch, view),
      replace:
        () =>
        ({ state, dispatch, view }) =>
          replaceCurrent(state, dispatch, view),
      replaceAll:
        () =>
        ({ state, dispatch, view }) =>
          replaceAll(state, dispatch, view),
    }
  },
  addProseMirrorPlugins() {
    return [search()]
  },
  addKeyboardShortcuts() {
    return {
      "Mod-f": ({ editor }) => {
        return editor.commands.showSearch()
      },
    }
  },
})
