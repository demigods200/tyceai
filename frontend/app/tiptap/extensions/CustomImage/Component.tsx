import { mergeAttributes, type NodeViewProps } from "@tiptap/core"
import { NodeViewWrapper } from "@tiptap/react"

export default function Component(props: NodeViewProps) {
  const { height, width } = props.node.attrs
  const { class: className, src }: Record<string, any> = props.decorations.reduce(
    (acc, curr) => mergeAttributes(acc, curr.type.attrs),
    props.node.attrs,
  )

  return (
    <NodeViewWrapper>
      <img className={className} src={src} height={height} width={width} style={{ height, width }} loading="lazy" />
    </NodeViewWrapper>
  )
}
