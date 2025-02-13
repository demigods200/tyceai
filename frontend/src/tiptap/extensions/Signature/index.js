import { Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"

const Signature = Node.create({
  name: "signature",
  group: "inline",
  atom: false,
  inline: true,
  selectable: false,
  parseHTML() {
    return [
      {
        tag: "span[data-signature]",
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", HTMLAttributes]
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
