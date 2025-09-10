import { Node } from "@tiptap/core"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tab: {
      /**
       * Add tab
       * @example editor.commands.addTab()
       */
      addTab: () => ReturnType
    }
  }
}

const Tab = Node.create({
  name: "tab",
  group: "inline",
  atom: true,
  inline: true,
  selectable: false,
  priority: 99, // let other extension use the tab key first
  parseHTML() {
    return [
      {
        tag: "span.tab-span",
      },
      {
        tag: "span.Apple-tab-span", // this is for supporting google docs tabs
      },
    ]
  },
  renderHTML() {
    const span = document.createElement("span")
    span.classList.add("tab-span")
    span.style.whiteSpace = "pre"
    span.contentEditable = "true"
    span.textContent = "\t"
    return span
  },
  addCommands() {
    return {
      addTab:
        () =>
        ({ commands, state }) => {
          const pos = state.doc.resolve(state.selection.to).pos
          return commands.insertContentAt(pos, {
            type: "tab",
          })
        },
    }
  },
  addKeyboardShortcuts() {
    return {
      Tab: ({ editor }) => editor.commands.addTab(),
    }
  },
})

export default Tab
