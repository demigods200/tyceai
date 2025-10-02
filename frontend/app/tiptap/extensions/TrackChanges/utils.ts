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
