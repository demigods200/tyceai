import Image from "@tiptap/extension-image"
import { ReactNodeViewRenderer } from "@tiptap/react"

import Component from "./Component"
import { s3ImagePlugin } from "./plugin"

const CustomImage = Image.extend({
  addAttributes() {
    return {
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
  addNodeView() {
    return ReactNodeViewRenderer(Component, {
      attrs: ({ node }) => {
        let style = `
height: ${node.attrs.height}px;
width: ${node.attrs.width}px;
margin-top: ${node.attrs.marginTop}cm;
margin-bottom: ${node.attrs.marginBottom}cm;
margin-left: ${node.attrs.marginLeft}cm;
margin-right: ${node.attrs.marginRight}cm;
`.trimStart()

        if (node.attrs.wrapStyle === "inline") {
          style += "display: inline-block"
        } else {
          style += `
display: flow-root;
position: relative;
top: ${node.attrs.top}px;
left: ${node.attrs.left}px;
`.trimStart()
        }
        return { style }
      },
    })
  },
  addProseMirrorPlugins() {
    return [s3ImagePlugin]
  },
})

export default CustomImage
