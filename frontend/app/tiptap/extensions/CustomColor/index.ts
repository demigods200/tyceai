import Color from "@tiptap/extension-color"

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
              const color = element.style.color

              if (!color && element.parentElement) {
                return this.parseHTML?.(element.parentElement)
              }

              // When you copy content from google docs it has color in rgb(x, x, x) format, convert it to hex code
              const match = color.match(/\brgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i)
              if (match) {
                const hex = match.slice(1).map((color) => {
                  const hexValue = parseInt(color, 10).toString(16)
                  return hexValue.length === 1 ? "0" + hexValue : hexValue
                })

                return color.replace(match[0], "#" + hex.join(""))
              }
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
