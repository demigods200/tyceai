import React from "react"
import { NodeViewContent, NodeViewWrapper, useCurrentEditor } from "@tiptap/react"

export default function Component() {
  const { editor } = useCurrentEditor()
  const show = true // editor.state.doc.attrs.showGenerated

  return (
    <NodeViewWrapper>
      <NodeViewContent style={show ? { backgroundColor: "yellow" } : {}} />
    </NodeViewWrapper>
  )
}
