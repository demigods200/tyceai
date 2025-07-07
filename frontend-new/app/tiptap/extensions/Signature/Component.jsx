import Image from "next/image"
import { NodeViewWrapper } from "@tiptap/react"

export default function Component() {
  return (
    <NodeViewWrapper style={{ display: "contents" }}>
      <span
        className="inline-flex flex-col items-center justify-between border border-dashed border-black"
        style={{ width: 200, aspectRatio: "2/1", textAlign: "center", padding: "10px" }}>
        Signature
        <Image src="/signature.png" alt="signature" unoptimized width={100} height={50} />
      </span>
    </NodeViewWrapper>
  )
}
