import { useEffect } from "react"
import Placeholder from "@tiptap/extension-placeholder"
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"

import "./input.css"

import { useMentions } from "@/hooks/use-mentions"
import useWorkspace from "@/hooks/use-workspace"
import { MentionExt } from "@/tiptap/extensions/Mention"
import DOMPurify from "dompurify"
import { marked } from "marked"

import { ALLOWED_URI_REGEXP } from "@/lib/constants"

type Props = {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  onKeyDown?: (e: KeyboardEvent) => void
}

export default function ComposeInput({ value, onValueChange, onKeyDown, placeholder }: Props) {
  const { openTab } = useWorkspace()

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ hardBreak: false, code: false, codeBlock: false }).extend({
        priority: 200,
        addKeyboardShortcuts() {
          return {
            Enter: () => true, // Enter key is handled by us to send message
            "Shift-Enter": () =>
              // Shift-Enter will behave as Enter
              this.editor.commands.first(({ commands }) => [
                () => commands.newlineInCode(),
                () => commands.splitListItem("listItem"),
                () => commands.createParagraphNear(),
                () => commands.liftEmptyBlock(),
                () => commands.splitBlock(),
              ]),
          }
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
      MentionExt,
    ],
    immediatelyRender: false,
    onUpdate(props) {
      onValueChange(props.editor.getHTML())
    },
    editorProps: {
      attributes: {
        id: "rich-compose",
        class: "focus:outline-hidden compose",
      },
      handlePaste(view, event, _slice) {
        if (!event.clipboardData || event.clipboardData.getData("text/html")) {
          return false
        }
        const markdown = event.clipboardData.getData("text/plain")
        const html = marked(markdown, { async: false })

        const cleanHTML = DOMPurify.sanitize(html, { ALLOWED_URI_REGEXP })

        if (editor) {
          event.preventDefault()
          editor.commands.insertContent(cleanHTML, {
            parseOptions: {
              preserveWhitespace: "full",
            },
          })
          return true
        }
        return view.pasteHTML(cleanHTML)
      },
      handleKeyDown(_view, event) {
        // Don't call parent onKeyDown if mention suggestion popup is active
        // Check for Mention popup, if it's active then only handle the event in subsequent plugin handlers
        const mentionPopup = document.querySelector(".mention-popup[data-active]")
        if (mentionPopup) {
          event.stopPropagation()
          return false
        }
        onKeyDown?.(event)
      },
      handleClick(view, _pos, event) {
        const el = (event.target as HTMLElement)?.closest(".mention") as HTMLElement | null
        if (!el) return false
        const pos = view.posAtDOM(el, 0)
        const node = view.state.doc.nodeAt(pos)

        if (node && node.type.name === "mention") {
          const documentId = node.attrs.id
          openTab({ documentId, mode: "editor" })
          event.preventDefault()
          return true
        }

        return false
      },
    },
  })

  useMentions(editor)

  useEffect(() => {
    if (!editor) {
      return
    }

    // Only update if content differs - prevents race condition with mention insertion
    const currentContent = editor.getHTML()
    if (currentContent !== value) {
      const pos = editor.state.selection.anchor
      editor
        ?.chain()
        .setContent(value, { parseOptions: { preserveWhitespace: "full" }, emitUpdate: false })
        .setTextSelection(pos)
        .run()
    }
  }, [editor, value])

  return (
    <EditorContent
      className="px-3 py-2 min-h-[3lh] max-h-[10lh] overflow-y-auto min-w-full text-sm text-black prose prose-li:my-0 prose-p:my-1 prose-headings:mb-2 prose-headings:mt-0 prose-ul:mt-0 prose-ol:mt-0 relative prose-li:marker:text-black"
      editor={editor}
    />
  )
}
