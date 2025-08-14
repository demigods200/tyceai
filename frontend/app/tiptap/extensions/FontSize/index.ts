import { Extension } from "@tiptap/react"

import { pxToPoints } from "@/lib/docx/utils"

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
            default: null,
            parseHTML(element) {
              const fontSize = element.style.fontSize

              if (!fontSize && element.parentElement) {
                return this.parseHTML?.(element.parentElement)
              }

              if (fontSize.endsWith("px")) {
                return Math.round(pxToPoints(parseInt(fontSize)))
              }

              return parseInt(fontSize)
            },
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
