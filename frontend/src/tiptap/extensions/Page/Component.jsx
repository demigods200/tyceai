import { NodeViewContent, NodeViewWrapper, useCurrentEditor } from "@tiptap/react"

export default function Component(props) {
  const padding = {
    paddingTop: `${props.node.attrs.marginTop}px`,
    paddingBottom: `${props.node.attrs.marginBottom}px`,
    paddingLeft: `${props.node.attrs.marginLeft}px`,
    paddingRight: `${props.node.attrs.marginRight}px`,
  }

  return (
    <NodeViewWrapper>
      <section
        className="border border-neutral-200 my-4 bg-white mx-auto font-serif select-none"
        data-show-generated={props.node.attrs.showGenerated}
        style={{
          // aspectRatio: "1/1.414", // aspect ratio of a4 page
          width: 894,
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
