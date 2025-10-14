import Color from "@tiptap/extension-color"
import toHex from "colornames"

import { rgbToHex } from "@/lib/docx/utils"

const CustomColor = Color.extend({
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
          color: {
            default: null,
            parseHTML(element) {
              let color = toHex(element.style.color) ?? element.style.color

              if (!color && element.parentElement) {
                return this.parseHTML?.(element.parentElement)
              }

              color = rgbToHex(color)

              return color.replace(/['"]+/g, "")
            },
            renderHTML: (attributes) => {
              if (!attributes.color) {
                return {}
              }

              return {
                style: `color: ${attributes.color}`,
              }
            },
          },
        },
      },
    ]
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
