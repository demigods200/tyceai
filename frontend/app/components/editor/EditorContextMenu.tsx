import {
  IconClearFormatting,
  IconClipboard,
  IconClipboardTypography,
  IconCopy,
  IconCut,
  IconSelectAll,
} from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"
import { toast } from "sonner"

import TableControls from "@/components/editor/table-controls"
import { getSelectedHTML } from "@/lib/tiptap"
import { ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from "../ui/context-menu"

export default function EditorContextMenu() {
  const { editor } = useCurrentEditor()
  if (!editor) {
    return
  }

  async function copyEditorContent() {
    if (!editor) {
      return
    }

    const html = getSelectedHTML(editor)
    const { from, to } = editor.state.selection
    const text = editor.state.doc.textBetween(from, to)
    const clipboardItem = new ClipboardItem({
      "text/plain": new Blob([text], { type: "text/plain" }),
      ...(html && {
        "text/html": new Blob([html], { type: "text/html" }),
      }),
    })
    await navigator.clipboard.write([clipboardItem])
  }

  const basicActions = [
    {
      icon: <IconCut />,
      label: "Cut",
      onClick: async () => {
        await copyEditorContent()
        const tr = editor.state.tr
        editor.state.selection.replace(tr)
        editor.view.dispatch(tr)
      },
    },
    {
      icon: <IconCopy />,
      label: "Copy",
      onClick: copyEditorContent,
    },
    {
      icon: <IconClipboardTypography />,
      label: "Paste",
      onClick: async () => {
        const clipboardItems = await navigator.clipboard.read().catch(() => {
          toast.error("Clipboard permission denied, enable Clipboard permissions in the browser", { richColors: true })
        })
        const item = clipboardItems?.at(0)
        if (!item) {
          return
        }

        if (item.types.includes("text/html")) {
          const blob = await item.getType("text/html")
          const text = await blob.text()
          return editor.view.pasteHTML(text)
        }

        if (item.types.includes("text/plain")) {
          const blob = await item.getType("text/plain")
          const text = await blob.text()
          return editor.view.pasteText(text)
        }
      },
    },
    {
      icon: <IconClipboard />,
      label: "Paste without formatting",
      onClick: async () => {
        const clipboardItems = await navigator.clipboard.read().catch(() => {
          toast.error("Clipboard permission denied, enable Clipboard permissions in the browser", { richColors: true })
        })
        const item = clipboardItems?.at(0)
        if (!item) {
          return
        }

        if (item.types.includes("text/plain")) {
          const blob = await item.getType("text/plain")
          const text = await blob.text()
          return editor.view.pasteText(text)
        }
      },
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
      <TableControls location="context-menu" />
    </ContextMenuContent>
  )
}
