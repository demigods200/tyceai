import { Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"

const PromptField = Node.create({
  name: "promptField",
  group: "inline",
  atom: false,
  inline: true,
  selectable: true,
  parseHTML() {
    return [
      {
        tag: "span[data-prompt]",
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", HTMLAttributes, 0]
  },
  isolating: true,
  selectable: false,
  addNodeView() {
    return ReactNodeViewRenderer(Component, {
      className: "contents",
    })
  },
  addAttributes() {
    return {
      field: {
        default: "",
        parseHTML: (element) => element.dataset.field || element.dataset.fieldName,
        renderHTML: (attributes) => {
          return {
            "data-field": attributes.field,
          }
        },
      },
      prompt: {
        default: "",
        parseHTML: (element) => element.dataset.prompt,
        renderHTML: (attributes) => {
          return {
            "data-prompt": attributes.prompt,
          }
        },
      },
    }
  },
  addCommands() {
    return {
      /** @returns {import("@tiptap/core").Command} */
      addPromptField:
        (attrs) =>
        ({ commands, state }) => {
          const pos = state.doc.resolve(state.selection.to).pos
          return commands.insertContentAt(pos, {
            type: "promptField",
            attrs,
          })
        },
    }
  },
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { state } = editor
        return false
      },
      "Ctrl-Enter": ({ editor }) => {
        return editor.commands.addNewPage()
      },
      Backspace: ({ editor }) => {
        return editor.commands.deletePage()
      },
    }
  },
})

export default PromptField
