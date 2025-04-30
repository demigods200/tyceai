import { NodeViewContent, NodeViewProps, NodeViewWrapper } from "@tiptap/react"

import { Button } from "@/components/ui/button"
import { acceptAIEdit, rejectAIEdit } from "./AIEditPlugin"

export default function Component(props: NodeViewProps) {
  const { getPos, editor, node } = props

  return (
    <NodeViewWrapper
      tabIndex={0}
      id={node.attrs["data-ai-edit-id"]}
      className="group relative border border-transparent focus-visible:outline-primary scroll-mb-40 scroll-mt-48">
      <NodeViewContent />
      <div className="hidden font-inter group-hover:flex group-focus-visible:flex items-center gap-2 absolute top-0 mb-12 right-0 tabular-nums animate-in slide-in-from-right-2 fade-in transition-all">
        <Button
          variant="ghost"
          className="bg-red-300 text-red-950 text-xs hover:bg-red-600 hover:text-white px-2 h-6"
          onClick={() => {
            rejectAIEdit(editor.view, getPos())
          }}>
          Reject
        </Button>
        <Button
          variant="ghost"
          className="bg-green-300 text-green-950 text-xs hover:bg-green-600 hover:text-white px-2 h-6"
          onClick={() => {
            acceptAIEdit(editor.view, getPos())
          }}>
          Accept
        </Button>
      </div>
    </NodeViewWrapper>
  )
}
