import { AIEditPlugin } from "@/tiptap/extensions/AIEditPlugin"
import { mergeAttributes, Node } from "@tiptap/core"
import { v4 as uuidv4 } from "uuid"

export function generateAIEditId() {
  return uuidv4()
}

export const AIEdit = Node.create({
  // Example of AI Edit node in HTML:
  // <div class="ai-edit-wrapper" data-edit-id="edit-id">
  //   <!-- content -->
  // </div>
  name: "AIEdit",

  group: "block",
  content: "block+", // must have one or more blocks
  defining: true,
  isolating: true,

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
    return ["div", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },

  addProseMirrorPlugins() {
    return [
      AIEditPlugin({ editor: this.editor }), // Pass editor instance via options
    ]
  },
})
