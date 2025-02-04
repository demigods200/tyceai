import { Extension } from "@tiptap/react"

/**
 * This helps with rular functionality
 */
const Indentation = Extension.create({
  name: "indentation",

  addOptions() {
    return {
      types: ["textStyle"],
    }
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          firstLine: {
            parseHTML: (element) => element.dataset.firstLine,
            renderHTML: (attributes) => {
              if (!attributes.firstLine) {
                return {}
              }

              return {
                style: `--first-line-indent: ${attributes.firstLine / 1440}in`, // these are in twips and 1440 twip = 1inch
              }
            },
          },
          right: {
            parseHTML: (element) => element.style.paddingRight,
            renderHTML: (attributes) => {
              if (!attributes.right) {
                return {}
              }

              return {
                style: `--right-indent: ${attributes.right / 1440}in`, // these are in twips and 1440 twip = 1inch
              }
            },
          },
          left: {
            parseHTML: (element) => element.style.paddingLeft,
            renderHTML: (attributes) => {
              if (!attributes.left) {
                return {}
              }

              return {
                style: `--left-indent: ${attributes.left / 1440}in`, // these are in twips and 1440 twip = 1inch
              }
            },
          },
        },
      },
    ]
  },
})

export default Indentation
