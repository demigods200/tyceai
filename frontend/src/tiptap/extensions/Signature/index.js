import { Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"

const Signature = Node.create({
  name: "signature",
  group: "block",
  atom: false,
  inline: false,
  selectable: true,
  parseHTML() {
    return [
      {
        tag: "div[data-signature]",
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", HTMLAttributes]
  },
  addNodeView() {
    return ReactNodeViewRenderer(Component, {
      className: "contents",
    })
  },
  addAttributes() {
    return {
      signature: {
        default: "",
        parseHTML: (element) => element.dataset.signature,
        renderHTML: (attributes) => {
          return {
            "data-signature": attributes.signature,
          }
        },
      },
    }
  },
  addCommands() {
    return {
      /** @returns {import("@tiptap/core").Command} */
      addSignature:
        (attrs) =>
          ({ commands, state }) => {
            const pos = state.doc.resolve(state.selection.to).pos
            return commands.insertContentAt(pos, {
              type: "signature",
              attrs,
            })
          },
    }
  },
})

export default Signature
