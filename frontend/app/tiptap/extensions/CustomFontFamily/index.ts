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
            parseHTML(element) {
              const fontFamily = element.style.fontFamily

              if (!fontFamily && element.parentElement) {
                return this.parseHTML?.(element.parentElement)
              }

              return fontFamily?.replace(/['"]/g, "")?.split(", ")?.at(0)?.trim()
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
