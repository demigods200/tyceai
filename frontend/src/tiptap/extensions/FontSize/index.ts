import { Extension } from "@tiptap/react"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    fontSize: {
      /**
       * Add spacing before and after paragraph
       * @example editor.commands.setFontSize()
       */
      setFontSize: (fontSize: number) => ReturnType
      /**
       * Add line spacing
       * @example editor.commands.unsetFontSize()
       */
      unsetFontSize: () => ReturnType
    }
  }
}

const FontSize = Extension.create({
  name: "fontSize",

  addOptions() {
    return {
      types: ["textStyle"],
    }
  },

  parseHTML() {
    return [
      {
        style: "font-size",
      },
    ]
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: 12,
            parseHTML: (element) => parseInt(element.style.fontSize),
            renderHTML: (attributes) => {
              if (!attributes.fontSize) {
                return {}
              }

              return {
                style: `font-size: ${attributes.fontSize}pt`,
              }
            },
            fontFamily: {
              default: null,
              parseHTML: (element) => element.style.fontFamily,
              renderHTML: (attributes) => {
                if (!attributes.fontFamily) {
                  return {}
                }

                return {
                  style: `font-family: ${attributes.fontFamily}`,
                }
              },
            },
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      setFontSize:
        (fontSize) =>
          ({ chain }) => {
            return chain().setTextStyleAndAttr({ fontSize }).run()
          },
      unsetFontSize:
        () =>
          ({ chain }) => {
            return chain().unsetTextStyleAndAttr(["fontSize"]).run()
          },
    }
  },
})

export default FontSize
