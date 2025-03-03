import { NodeViewContent, NodeViewWrapper, useCurrentEditor } from "@tiptap/react"

import { pageBreakPluginKey } from "./page-break-plugin"

export default function Component(props) {
  const { editor } = useCurrentEditor()
  const { marginTop, marginBottom, marginLeft, marginRight, pageHeight } = props.node.attrs
  const padding = {
    paddingTop: `${marginTop}px`,
    paddingBottom: `${marginBottom}px`,
    paddingLeft: `${marginLeft}px`,
    paddingRight: `${marginRight}px`,
  }
  const state = pageBreakPluginKey.getState(editor.state)
  const noOfPages = state.noOfPages + 1

  return (
    <NodeViewWrapper>
      <section
        className="border border-neutral-200 my-4 bg-white mx-auto font-serif select-none overflow-x-hidden"
        style={{
          minHeight: noOfPages * pageHeight - marginTop - marginBottom,
          width: props.node.attrs.pageWidth,
          overflowX: "clip",
          color: "black",
          fontFamily: "Times New Roman",
          userSelect: "none",
          ...padding,
        }}>
        <NodeViewContent className="content" />
      </section>
    </NodeViewWrapper>
  )
}
