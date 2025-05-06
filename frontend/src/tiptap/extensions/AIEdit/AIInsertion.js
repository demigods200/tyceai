import { mergeAttributes, Node } from "@tiptap/core"

// Simple wrapper node for content marked for insertion
export const AIInsertion = Node.create({
  name: "aiInsertion",
  group: "block", // Treat as a block-level element within AIEdit
  content: "inline+", // Can contain one or more blocks
  defining: false,
  isolating: false,

  parseHTML() {
    return [
      {
        tag: "ins",
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ["ins", mergeAttributes(HTMLAttributes), 0] // 0 renders content
  },
})
