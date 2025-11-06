import Image from "@tiptap/extension-image"
import { Plugin } from "@tiptap/pm/state"
import { mergeAttributes, ReactNodeViewRenderer } from "@tiptap/react"

import { s3ImagePlugin } from "./plugin"

const CustomImage = Image.extend({
  renderHTML({ node, HTMLAttributes }) {
    const span = document.createElement("span")
    const img = document.createElement("img")
    const attrs = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)
    const { offsetTop, offsetLeft } = attrs
    if (node.attrs.wrapStyle === "inline") {
      span.style.display = "inline-block"
    } else {
      span.style.display = "flow-root"
      span.style.position = "relative"
      span.style.top = node.attrs.top + "px"
      span.style.left = node.attrs.left + "px"
    }
    span.style.overflow = "clip"
    span.style.height = node.attrs.height + "px"
    span.style.width = node.attrs.width + "px"
    span.style.marginTop = node.attrs.marginTop + "cm"
    span.style.marginBottom = node.attrs.marginBottom + "cm"
    span.style.marginLeft = node.attrs.marginLeft + "cm"
    span.style.marginRight = node.attrs.marginRight + "cm"
    for (var key in attrs) {
      img.setAttribute(key, attrs[key])
    }
    img.style.transform = `translate(${-offsetLeft || 0}%, ${-offsetTop || 0}%)`
    span.append(img)
    return span
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      src: {
        default: null,
        renderHTML: ({ src }) => src && { src },
      },
      key: {
        default: null,
        parseHTML: (element) => element.dataset.key,
        renderHTML: ({ key }) => key && { "data-key": key },
      },
      wrapStyle: {
        // could be inline for now. we will add support for more later (ie. square, front of text, behind text, top bottom, tight)
        default: null,
        renderHTML: () => null,
      },
      top: {
        default: null,
      },
      left: {
        default: null,
      },
      offsetTop: {
        default: null,
      },
      offsetLeft: {
        default: null,
      },
      height: {
        default: null,
      },
      width: {
        default: null,
      },
      marginTop: {
        default: 0,
      },
      marginBottom: {
        default: 0,
      },
      marginLeft: {
        default: 0,
      },
      marginRight: {
        default: 0,
      },
    }
  },
  addProseMirrorPlugins() {
    return [s3ImagePlugin]
  },
})

export default CustomImage
