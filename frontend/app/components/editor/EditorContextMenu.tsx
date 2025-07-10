import {
  IconClearFormatting,
  IconClipboard,
  IconClipboardTypography,
  IconCopy,
  IconCut,
  IconSelectAll,
} from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { getTableControls } from "@/lib/tiptap"
import { ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from "../ui/context-menu"

export default function EditorContextMenu() {
  const { editor } = useCurrentEditor()

  if (!editor) {
    return
  }

  const basicActions = [
    {
      icon: <IconCut />,
      label: "Cut",
      onClick: () => {
        document.execCommand("cut")
      },
    },
    {
      icon: <IconCopy />,
      label: "Copy",
      onClick: () => {
        document.execCommand("copy")
      },
    },
    {
      icon: <IconClipboardTypography />,
      label: "Paste",
      onClick: () => {
        document.execCommand("paste")
      },
    },
    {
      icon: <IconClipboard />,
      label: "Paste without formatting",
      onClick: () => {},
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

  const tableActions = getTableControls(editor)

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
            <ContextMenuItem key={action.label} onClick={action.onClick} inset={!action.icon}>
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
