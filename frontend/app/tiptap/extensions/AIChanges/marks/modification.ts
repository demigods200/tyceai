import { Mark, mergeAttributes } from "@tiptap/core"

// Modification mark
export const Modification = Mark.create({
  name: "modification",
  inclusive: false,
  excludes: "deletion insertion",

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.dataset.id && JSON.parse(element.dataset.id),
        renderHTML: (attrs) => ({ "data-id": JSON.stringify(attrs.id) }),
      },
      type: {
        default: null,
        parseHTML: (element) => element.dataset.modType,
        renderHTML: (attrs) => ({ "data-mod-type": attrs.type }),
      },
      previousValue: {
        default: null,
        parseHTML: (element) => element.dataset.modPrevVal,
        renderHTML: (attrs) => ({ "data-mod-prev-val": JSON.stringify(attrs.previousValue) }),
      },
      newValue: {
        default: null,
        parseHTML: (element) => element.dataset.modNewVal,
        renderHTML: (attrs) => ({ "data-mod-new-val": JSON.stringify(attrs.newValue) }),
      },
    }
  },

  parseHTML() {
    return [{ tag: "span[data-type='modification']" }, { tag: "div[data-type='modification']" }]
  },

  renderHTML({ mark: _, HTMLAttributes }) {
    const tag = "div"
    return [tag, mergeAttributes({ "data-type": "modification" }, HTMLAttributes), 0]
  },
})
