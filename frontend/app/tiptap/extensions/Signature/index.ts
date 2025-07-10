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
})

export default Signature
