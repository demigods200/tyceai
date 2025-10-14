import { useEditorStore } from "@/hooks/use-editor-store"
import { useTabStore } from "@/stores/workspace-store"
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

export async function waitForDocument(documentId: string | undefined) {
  return new Promise<Editor>((resolve) => {
    let interval = setInterval(() => {
      const { currentTab } = useTabStore.getState()
      const { editor, documentStatus } = useEditorStore.getState()
      if (currentTab?.documentId === documentId && documentStatus?.status === "loaded" && editor) {
        clearInterval(interval)
        resolve(editor)
      }
    }, 50)
  })
}

export function cssSelectorToPos(editor: Editor | undefined, selector: string | string[]) {
  if (Array.isArray(selector)) {
    selector = selector.join(", ")
  }

  // fix id selector see: https://developer.mozilla.org/en-US/docs/Web/API/Element/querySelector#selectors
  selector = selector.replaceAll(/#(.{8})/g, (_, val) => "#" + CSS.escape(val))

  const elements = editor?.view.dom.querySelectorAll(selector)
  if (!editor || !elements?.length) {
    return []
  }

  return Array.from(elements).map((ele) => editor.view.posAtDOM(ele, 0) - 1)
}
