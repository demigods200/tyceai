import { Extension } from "@tiptap/react"

/**
 * This allows us to attach extra attributes (start, type) to lists for better formatting
 * It will help in future to create complex list styles
 */
const ExtendedList = Extension.create({
  name: "extendedList",

  addOptions() {
    return {
      types: ["textStyle"],
    }
  },

  addGlobalAttributes() {
    return [
      {
        types: ["orderedList", "bulletList"],
        attributes: {
          start: {
            default: 0,
            parseHTML: (element) => element.start,
            renderHTML: (attributes) => {
              if (!attributes.start) {
                return {}
              }

              return {
                start: attributes.start,
              }
            },
          },
          type: {
            default: "1",
            parseHTML: (element) => element.type,
            renderHTML: (attributes) => {
              if (!attributes.type) {
                return {}
              }

              return {
                type: attributes.type,
              }
            },
          },
        },
      },
    ]
  },
})

export default ExtendedList
