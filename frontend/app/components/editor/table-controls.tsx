import { IconArrowMerge, IconLayoutDistributeVertical, IconPlus, IconTrash } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu"
import { MenubarItem, MenubarSeparator } from "@/components/ui/menubar"

type Props = {
  location: "context-menu" | "menu-bar"
}

export default function TableControls({ location }: Props) {
  const { editor } = useCurrentEditor()
  const { isTable, colspan, rowspan, selectedCells } = useEditorState({
    editor,
    selector({ editor }) {
      const { colspan, rowspan } = editor?.getAttributes("tableCell") ?? editor?.getAttributes("tableHeader") ?? {}
      let selectedCells = 0
      editor?.state.selection.content().content.descendants((node) => {
        if (["tableCell", "tableHeader"].includes(node.type.name)) {
          selectedCells += 1
          return false
        }

        return true
      })
      return {
        isTable: editor?.isActive("table"),
        colspan,
        rowspan,
        selectedCells,
      }
    },
  }) ?? { isTable: false, rowspan: 1, colspan: 1, selectedCells: 0 }

  if (!editor || !isTable) {
    return null
  }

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
    null,
    {
      icon: <IconLayoutDistributeVertical />,
      label: "Distribute Columns",
      onClick: () => {
        editor.chain().focus().distributeColumns().run()
      },
    },
  ]

  if (colspan > 1 || rowspan > 1 || selectedCells > 1) {
    tableActions.push({
      icon: <IconArrowMerge />,
      label: selectedCells > 1 ? "Merge Cells" : "Split Cells",
      onClick: () => {
        editor.chain().focus().mergeOrSplit().run()
      },
    })
  }

  if (location === "context-menu") {
    return tableActions.map((action, idx) =>
      action ? (
        <ContextMenuItem key={action.label} onClick={action.onClick} inset={!action.icon}>
          {action.icon}
          {action.label}
        </ContextMenuItem>
      ) : (
        <ContextMenuSeparator key={idx} />
      ),
    )
  }

  return tableActions.slice(1).map((action, index) =>
    action ? (
      <MenubarItem key={action.label} onSelect={action.onClick} inset={!action.icon} className="gap-2">
        {action.icon}
        {action.label}
      </MenubarItem>
    ) : (
      <MenubarSeparator key={index} />
    ),
  )
}
