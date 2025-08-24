import TextAlign from "@tiptap/extension-text-align"

const alignments = ["left", "center", "right", "justify"]

const CustomTextAlign = TextAlign.extend({
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          textAlign: {
            default: this.options.defaultAlignment,
            parseHTML(element) {
              const alignment = element.style.textAlign
              if (!alignment && element.parentElement) {
                return this.parseHTML?.(element.parentElement)
              }

              return alignments.includes(alignment) ? alignment : null
            },
            renderHTML: (attributes) => {
              if (!attributes.textAlign) {
                return {}
              }

              return { style: `text-align: ${attributes.textAlign}` }
            },
          },
        },
      },
    ]
  },
})

export default CustomTextAlign
