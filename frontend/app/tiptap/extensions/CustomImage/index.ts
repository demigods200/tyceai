import Image from "@tiptap/extension-image"

const CustomImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      height: {
        default: null,
        parseHTML: (element: HTMLImageElement) => element.height || element.style.height,
        renderHTML({ height }) {
          return height && { style: `height: ${height}px`, height }
        },
      },
      width: {
        default: null,
        parseHTML: (element: HTMLImageElement) => element.width || element.style.width,
        renderHTML({ width }) {
          return width && { style: `height: ${width}px`, width }
        },
      },
      marginTop: {
        default: 0,
        parseHTML: (element) => element.style.marginTop,
        renderHTML({ marginTop }) {
          return marginTop && { style: `margin-top: ${marginTop}cm` }
        },
      },
      marginBottom: {
        default: 0,
        parseHTML: (element) => element.style.marginBottom,
        renderHTML({ marginBottom }) {
          return marginBottom && { style: `margin-bottom: ${marginBottom}cm` }
        },
      },
      marginLeft: {
        default: 0,
        parseHTML: (element) => element.style.marginLeft,
        renderHTML({ marginLeft }) {
          return marginLeft && { style: `margin-left: ${marginLeft}cm` }
        },
      },
      marginRight: {
        default: 0,
        parseHTML: (element) => element.style.marginRight,
        renderHTML({ marginRight }) {
          return marginRight && { style: `margin-right: ${marginRight}cm` }
        },
      },
    }
  },
})

export default CustomImage
