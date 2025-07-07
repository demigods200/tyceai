import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react"

import { cmToPixels } from "@/lib/docx/utils"

export default function Component(props: NodeViewProps) {
  const { marginTop, marginBottom, marginLeft, marginRight, pageHeight, pageWidth } = props.node.attrs

  return (
    <NodeViewWrapper>
      <section
        className="border border-neutral-200 my-4 bg-white mx-auto font-serif select-none overflow-x-hidden"
        style={{
          minHeight: cmToPixels(pageHeight),
          width: cmToPixels(pageWidth),
          overflowX: "clip",
          color: "black",
          fontFamily: "Times New Roman",
          userSelect: "none",
        }}>
        <NodeViewContent
          style={{
            marginTop: cmToPixels(marginTop),
            marginBottom: cmToPixels(marginBottom),
            marginLeft: cmToPixels(marginLeft),
            marginRight: cmToPixels(marginRight),
          }}
        />
      </section>
    </NodeViewWrapper>
  )
}
