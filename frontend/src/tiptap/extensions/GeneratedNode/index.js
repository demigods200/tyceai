import { Extension } from "@tiptap/react"

/**
 * This helps with rular functionality
 */
const GeneratedNode = Extension.create({
  name: "generatedNode",

  addOptions() {
    return {
      types: ["textStyle"],
    }
  },

  parseHTML() {
    return [
      {
        style: "padding-inline-start",
      },
      {
        style: "padding-inline-end",
      },
    ]
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          generated: {
            default: false,
            parseHTML: (element) => {
              return Boolean(element.dataset.generated)
            },
            renderHTML: (attributes) => {
              if (!attributes.generated) {
                return {}
              }

              return {
                "data-generated": true,
              }
            },
          },
        },
      },
    ]
  },
})

export default GeneratedNode
