import { mergeAttributes, Node } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"

import { AIDeletion } from "./AIDeletion"
import { AIInsertion } from "./AIInsertion"
import Component from "./Component"

export function generateAIEditId() {
  return crypto.randomUUID()
}

export const AIEdit = Node.create({
  name: "AIEdit",

  group: "block",
  content: `${AIDeletion.name}? ${AIInsertion.name}?`,
  defining: true, // This node defines a specific edit unit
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
      class: {
        default: "ai-edit-wrapper",
        parseHTML: (element) => element.getAttribute("class"),
        renderHTML: (attributes) => {
          return { class: attributes.class }
        },
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: "div.ai-edit-wrapper[data-ai-edit-id]",
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0] // 0 renders child content
  },

  addProseMirrorPlugins() {
    return []
    // return [AIEditPlugin({ editor: this.editor })]
  },
})
