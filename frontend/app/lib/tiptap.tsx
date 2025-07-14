import { IconPlus, IconTrash } from "@tabler/icons-react"
import { Editor } from "@tiptap/core"
import { useEditorState } from "@tiptap/react"

export function getTableControls(editor: Editor) {
  const isTable = useEditorState({
    editor,
    selector(context) {
      return context.editor.isActive("table")
    },
  })

  const tableActions = [
    null,
    {
      icon: <IconPlus />,
      label: "Insert row above",

      onClick: () => {
        editor.chain().focus().addRowBefore().run()
      },
    },
    {
      icon: <IconPlus />,
      label: "Insert row below",
      onClick: () => {
        editor.chain().focus().addRowAfter().run()
      },
    },
    {
      icon: <IconPlus />,
      label: "Insert column left",
      onClick: () => {
        editor.chain().focus().addColumnBefore().run()
      },
    },
    {
      icon: <IconPlus />,
      label: "Insert column right",
      onClick: () => {
        editor.chain().focus().addColumnAfter().run()
      },
    },
    null,
    {
      icon: <IconTrash />,
      label: "Delete column",
      onClick: () => {
        editor.chain().focus().deleteColumn().run()
      },
    },
    {
      icon: <IconTrash />,
      label: "Delete row",
      onClick: () => {
        editor.chain().focus().deleteRow().run()
      },
    },
    {
      icon: <IconTrash />,
      label: "Delete table",
      onClick: () => {
        editor.chain().focus().deleteTable().run()
      },
    },
  ]

  if (isTable) {
    const { colspan, rowspan } = editor.getAttributes("tableCell") ?? editor.getAttributes("tableHeader") ?? {}
    let selectedCells = 0
    editor.state.selection.content().content.descendants((node) => {
      if (["tableCell", "tableHeader"].includes(node.type.name)) {
        selectedCells += 1
        return false
      }

      return true
    })

    if (colspan > 1 || rowspan > 1 || selectedCells > 1) {
      tableActions.push({
        icon: <></>,
        label: selectedCells > 1 ? "Merge Cells" : "Split Cells",
        onClick: () => {
          editor.chain().focus().mergeOrSplit().run()
        },
      })
    }
  }

  return tableActions
}
