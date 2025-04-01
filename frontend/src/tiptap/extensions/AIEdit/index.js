import { AIEditPlugin } from "@/tiptap/extensions/AIEditPlugin"
import { mergeAttributes, Node } from "@tiptap/core"
import { v4 as uuidv4 } from "uuid"

import { AIDeletion } from "./AIDeletion"
import { AIInsertion } from "./AIInsertion"

export function generateAIEditId() {
  return uuidv4()
}

export const AIEdit = Node.create({
  name: "AIEdit",

  group: "block",
  content: `${AIDeletion.name}? ${AIInsertion.name}?`,
  defining: true, // This node defines a specific edit unit
  isolating: true, // Isolate the edit content from surroundings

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
    return [AIEditPlugin({ editor: this.editor })]
  },
})
