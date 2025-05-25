import FontFamily from "@tiptap/extension-font-family"

const CustomFontFamily = FontFamily.extend({
  addOptions() {
    return {
      types: ["textStyle"],
    }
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
