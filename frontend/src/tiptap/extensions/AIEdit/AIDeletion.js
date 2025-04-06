import { mergeAttributes, Node } from "@tiptap/core"

// Simple wrapper node for content marked for deletion
export const AIDeletion = Node.create({
  name: "aiDeletion",
  group: "block", // Treat as a block-level element within AIEdit
  content: "block+", // Can contain one or more blocks (might be empty)
  defining: false, // Not defining on its own, part of AIEdit
  isolating: false, // Don't isolate content within it

  parseHTML() {
    return [
      {
        tag: "div.ai-deletion", // How to recognize this if loading/pasting HTML
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { class: "ai-deletion" }), 0] // 0 renders content
  },
})
