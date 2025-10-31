import { mergeAttributes } from "@tiptap/core"
import Image from "@tiptap/extension-image"

const CustomImage = Image.extend({
  renderHTML({ node, HTMLAttributes }) {
    const span = document.createElement("span")
    const img = document.createElement("img")
    const attrs = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)
    if (node.attrs.wrapStyle === "inline") {
      span.style.display = "inline-block"
    } else {
      span.style.display = "flow-root"
      span.style.position = "relative"
      span.style.top = node.attrs.top + "px"
      span.style.left = node.attrs.left + "px"
    }
    span.style.height = node.attrs.height + "px"
    span.style.width = node.attrs.width + "px"
    span.style.marginTop = node.attrs.marginTop + "cm"
    span.style.marginBottom = node.attrs.marginBottom + "cm"
    span.style.marginLeft = node.attrs.marginLeft + "cm"
    span.style.marginRight = node.attrs.marginRight + "cm"
    for (var key in attrs) {
      img.setAttribute(key, attrs[key])
    }
    span.append(img)
    return span
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      wrapStyle: {
        // could be inline for now. we will add support for more later (ie. square, front of text, behind text, top bottom, tight)
        default: null,
        renderHTML: () => null,
      },
      top: {
        default: null,
        parseHTML: (element) => element.style.top,
        renderHTML: () => null,
      },
      left: {
        default: null,
        parseHTML: (element) => element.style.left,
        renderHTML: () => null,
      },
      height: {
        default: null,
        parseHTML: (element: HTMLImageElement) => element.height || element.style.height,
        renderHTML: ({ height }) => height && { style: `height: ${height}px`, height },
      },
      width: {
        default: null,
        parseHTML: (element: HTMLImageElement) => element.width || element.style.width,
        renderHTML: ({ width }) => width && { style: `width: ${width}px`, width },
      },
      marginTop: {
        default: 0,
        parseHTML: (element) => element.style.marginTop,
        renderHTML: () => null,
      },
      marginBottom: {
        default: 0,
        parseHTML: (element) => element.style.marginBottom,
        renderHTML: () => null,
      },
      marginLeft: {
        default: 0,
        parseHTML: (element) => element.style.marginLeft,
        renderHTML: () => null,
      },
      marginRight: {
        default: 0,
        parseHTML: (element) => element.style.marginRight,
        renderHTML: () => null,
      },
    }
  },
})

export default CustomImage
