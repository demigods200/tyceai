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
          // firstLineIndent: {
          //   default: 0,
          //   parseHTML: (element) =>
          //     Number(element.style.getPropertyValue("--first-line-indent").replace("in", "")) * 1440,
          //   renderHTML: (attributes) => {
          //     if (!attributes.firstLineIndent) {
          //       return {}
          //     }
          //
          //     return {
          //       style: `--first-line-indent: ${attributes.firstLineIndent / 1440}in`, // these are in twips and 1440 twip = 1inch
          //     }
          //   },
          // },
          rightIndent: {
            default: 0,
            parseHTML: (element) => Number(element.style.getPropertyValue("--right-indent").replace("in", "")) * 1440,
            renderHTML: (attributes) => {
              if (!attributes.rightIndent) {
                return {}
              }

              return {
                style: `--right-indent: ${attributes.rightIndent / 1440}in`, // these are in twips and 1440 twip = 1inch
              }
            },
          },
          leftIndent: {
            default: 0,
            parseHTML: (element) => Number(element.style.getPropertyValue("--left-indent").replace("in", "")) * 1440,
            renderHTML: (attributes) => {
              if (!attributes.leftIndent) {
                return {}
              }

              return {
                style: `--left-indent: ${attributes.leftIndent / 1440}in`, // these are in twips and 1440 twip = 1inch
              }
            },
          },
        },
      },
    ]
  },
})

export default Indentation
