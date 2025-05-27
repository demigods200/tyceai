import FontFamily from "@tiptap/extension-font-family"

const CustomFontFamily = FontFamily.extend({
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
          fontFamily: {
            default: null,
            parseHTML: (element) => {
              return element.style.fontFamily?.replace(/['"]/g, "")
            },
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
    ]
  },

  addCommands() {
    return {
      setFontFamily(fontFamily) {
        return ({ chain }) => chain().setTextStyleAndAttr({ fontFamily }).run()
      },
      unsetFontFamily() {
        return ({ chain }) => chain().unsetTextStyleAndAttr(["fontFamily"]).run()
      },
    }
  },
})

export default CustomFontFamily
