import { Mark, mergeAttributes } from "@tiptap/core"

export const Deletion = Mark.create({
  name: "deletion",
  inclusive: false,
  excludes: "insertion modification deletion",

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
    return [{ tag: "del" }]
  },

  renderHTML({ HTMLAttributes }) {
    return ["del", mergeAttributes(HTMLAttributes), 0]
  },
})
