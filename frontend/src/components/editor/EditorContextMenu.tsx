import {
  IconClearFormatting,
  IconClipboard,
  IconClipboardTypography,
  IconCopy,
  IconCut,
  IconPlus,
  IconSelectAll,
  IconTrash,
} from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from "../ui/context-menu"

export default function EditorContextMenu() {
  const { editor } = useCurrentEditor()

  const basicActions = [
    {
      icon: <IconCut />,
      label: "Cut",
      onClick: () => { },
    },
    {
      icon: <IconCopy />,
      label: "Copy",
      onClick: () => { },
    },
    {
      icon: <IconClipboardTypography />,
      label: "Paste",
      onClick: () => { },
    },
    {
      icon: <IconClipboard />,
      label: "Paste without formatting",
      onClick: () => { },
    },
    {
      icon: <IconSelectAll />,
      label: "Select all",
      onClick: () => {
        editor.chain().focus().selectAll().run()
      },
    },
    {
      icon: <IconClearFormatting />,
      label: "Clear formatting",
      onClick: () => {
        editor.chain().focus().unsetAllMarks().run()
      },
    },
  ]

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

  if (editor.isActive("table")) {
    const { colspan } = editor.getAttributes("tableCell") ?? editor.getAttributes("tableHeader") ?? {}
    const nodes = editor.state.selection.content().content.forEach

    if (colspan > 1 || nodes.length > 1) {
      tableActions.push({
        icon: null,
        label: nodes.length > 1 ? "Merge Cells" : "Split Cells",
        onClick: () => {
          editor.chain().focus().mergeOrSplit().run()
        },
      })
    }
  }

  return (
    <ContextMenuContent className="bg-white">
      {basicActions.map((action, idx) =>
        action ? (
          <ContextMenuItem key={action.label} onClick={action.onClick}>
            {action.icon}
            {action.label}
          </ContextMenuItem>
        ) : (
          <ContextMenuSeparator key={idx} />
        ),
      )}
      {editor.isActive("table") &&
        tableActions.map((action, idx) =>
          action ? (
            <ContextMenuItem key={action.label} onClick={action.onClick}>
              {action.icon}
              {action.label}
            </ContextMenuItem>
          ) : (
            <ContextMenuSeparator key={idx} />
          ),
        )}
    </ContextMenuContent>
  )
}
