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
            default: 10,
            parseHTML: (element) => {
              // throw new Error(element.style)
              return (
                parseInt(element.style.paddingInlineEnd) * 15 || // when you copy paste the content from google docs it's in px. 1px = 15twips
                parseInt(element.style.getPropertyValue("--right-indent")) * 1440 // when you parse it from css variable it's in inches. 1in = 1440 twips
              )
            },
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
            default: 10,
            parseHTML: (element) =>
              parseInt(element.style.paddingInlineStart) * 15 ||
              parseInt(element.style.getPropertyValue("--left-indent")) * 1440,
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
