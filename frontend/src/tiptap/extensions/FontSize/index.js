import { Extension } from "@tiptap/react"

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
            return chain().setMark("textStyle", { fontSize }).run()
          },
      unsetFontSize:
        () =>
          ({ chain }) => {
            return chain().setMark("textStyle", { fontSize: undefined }).removeEmptyTextStyle().run()
          },
    }
  },
})

export default FontSize
