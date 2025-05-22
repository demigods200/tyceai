import Color from "@tiptap/extension-color"

const CustomColor = Color.extend({
  addOptions() {
    return {
      types: ["textStyle"],
    }
  },

  addCommands() {
    return {
      setColor(color) {
        return ({ chain }) => chain().setTextStyleAndAttr({ color }).run()
      },
      unsetColor() {
        return ({ chain }) => chain().unsetTextStyleAndAttr(["color"]).run()
      },
    }
  },
})

export default CustomColor
