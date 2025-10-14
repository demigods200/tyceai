import { Mark, mergeAttributes } from "@tiptap/core"

// Insertion mark
export const Insertion = Mark.create({
  name: "insertion",
  inclusive: false,
  excludes: "deletion modification insertion",

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => JSON.parse(element.dataset.id!),
        renderHTML: (attrs) => ({ "data-id": JSON.stringify(attrs.id) }),
      },
      inline: {
        default: true,
        parseHTML: (element) => element.dataset.inline === "true",
        renderHTML: (attrs) => ({ "data-inline": String(attrs.inline) }),
      },
    }
  },

  parseHTML() {
    return [{ tag: "ins" }]
  },

  renderHTML({ HTMLAttributes }) {
    return ["ins", mergeAttributes(HTMLAttributes), 0]
  },
})
