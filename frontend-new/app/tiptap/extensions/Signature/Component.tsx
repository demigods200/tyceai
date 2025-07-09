import { NodeViewWrapper } from "@tiptap/react"

export default function Component() {
  return (
    <NodeViewWrapper style={{ display: "contents" }}>
      <span
        className="inline-flex flex-col items-center justify-between border border-dashed border-black"
        style={{ width: 200, aspectRatio: "2/1", textAlign: "center", padding: "10px" }}>
        Signature
        <img src="/signature.png" alt="signature" width={100} height={50} />
      </span>
    </NodeViewWrapper>
  )
}
