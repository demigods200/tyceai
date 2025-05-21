import { Extension } from "@tiptap/react"

const listMap = {
  1: "decimal",
  i: "lower-roman",
  I: "upper-roman",
  a: "lower-alpha",
  A: "upper-alpha",
}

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
            parseHTML: (element) => element.getAttribute("start"),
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
            parseHTML: (element) =>
              (element.style.listStyleType ?? element.tagName.toLowerCase() === "ol") ? "1" : "",
            renderHTML: (attributes) => {
              if (!attributes.type) {
                return {}
              }

              return {
                style: `list-style-type: ${listMap[attributes.type] ?? attributes.type}`,
              }
            },
          },
        },
      },
    ]
  },
})

export default ExtendedList
