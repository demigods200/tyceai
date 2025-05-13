import { mergeAttributes, Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"

export function generateAIEditId() {
  return crypto.randomUUID()
}

export const AIEdit = Node.create({
  name: "AIEdit",
  group: "block",
  isolating: true, // Isolate the edit content from surroundings
  addNodeView() {
    return ReactNodeViewRenderer(Component, {
      className: "contents",
    })
  },
  addAttributes() {
    return {
      "data-ai-edit-id": {
        default: null,
        parseHTML: (element) => element.getAttribute("data-ai-edit-id"),
        renderHTML: (attributes) => {
          return attributes["data-ai-edit-id"] ? { "data-ai-edit-id": attributes["data-ai-edit-id"] } : {}
        },
        keepOnSplit: false,
      },
      changes: {
        default: "",
      },
    }
  },
  addNodeView() {
    return ReactNodeViewRenderer(Component, {
      className: "contents",
    })
  },
  parseHTML() {
    return [
      {
        tag: "div.ai-edit-wrapper[data-ai-edit-id]",
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)]
  },
})
