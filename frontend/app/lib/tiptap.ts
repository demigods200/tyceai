import type { Editor } from "@tiptap/core"
import { DOMSerializer } from "@tiptap/pm/model"
import { CellSelection } from "@tiptap/pm/tables"

export function getSelectedHTML(editor: Editor) {
  const serializer = DOMSerializer.fromSchema(editor.schema)
  const slice = editor.state.selection.content()
  const context = serializer.serializeFragment(slice.content, { document })
  if (editor.state.selection instanceof CellSelection) {
    const elem = document.createElement("div")
    const table = document.createElement("table")
    table.append(context)
    elem.append(table)
    if (table.firstElementChild?.tagName.toLowerCase() !== "table") {
      return elem.firstElementChild?.outerHTML
    } else {
      return elem.firstElementChild?.getHTML()
    }
  }
  return context.firstElementChild?.getHTML()
}
