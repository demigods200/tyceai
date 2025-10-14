import type { EditorState } from "@tiptap/pm/state"

export function getChanges(state: EditorState) {
  const changeIds: Array<string | number> = []

  state.doc.descendants((node) => {
    const mark = node.marks.find(
      (mark) => mark.type.name === "insertion" || mark.type.name === "deletion" || mark.type.name === "modification",
    )
    if (mark) {
      changeIds.push(mark.attrs.id)
    }
    return true
  })
  return [...new Set(changeIds)]
}

export function getChange(state: EditorState, changeId: string | number) {
  let from = null as number | null
  let to = null as number | null
  state.doc.descendants((node, pos) => {
    const mark = node.marks.find(
      (mark) => mark.type.name === "insertion" || mark.type.name === "deletion" || mark.type.name === "modification",
    )
    if (mark?.attrs["id"] !== changeId) return true
    if (from === null) {
      from = pos
      to = pos + node.nodeSize
      return false
    }
    to = pos + node.nodeSize
    return false
  })
  if (from === null || to === null) {
    return null
  }

  return {
    from,
    to,
  }
}
