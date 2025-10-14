import type { EditorState } from "@tiptap/pm/state"

export function getRangeByNodeId(state: EditorState, nodeId: string) {
  let from = null as number | null
  let to = null as number | null
  state.doc.descendants((node, pos) => {
    if (node?.attrs["id"] !== nodeId) return true
    from = pos
    to = pos + node.nodeSize
    return false
  })
  if (from === null || to === null) {
    return null
  }
  return { from, to }
}
