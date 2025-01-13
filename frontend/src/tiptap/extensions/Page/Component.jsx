import { NodeViewContent, NodeViewWrapper } from "@tiptap/react"

export default function Component(props) {
  const padding = {
    paddingTop: `${props.node.attrs.paddingTop}px`,
    paddingBottom: `${props.node.attrs.paddingBottom}px`,
    paddingLeft: `${props.node.attrs.paddingLeft}px`,
    paddingRight: `${props.node.attrs.paddingRight}px`,
  }

  return (
    <NodeViewWrapper style={{ width: "max-content" }}>
      <section
        className="border border-black my-2 bg-white font-serif"
        style={{
          aspectRatio: "1/1.414",
          width: 842,
          maxWidth: 842,
          color: "black",
          fontFamily: "Times New Roman",
          ...padding,
        }}>
        <NodeViewContent className="content" />
      </section>
    </NodeViewWrapper>
  )
}
