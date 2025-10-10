import { useEffect, useRef } from "react"
import type { Editor } from "@tiptap/core"
import Mention from "@tiptap/extension-mention"
import Placeholder from "@tiptap/extension-placeholder"
import { EditorContent, ReactRenderer, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import tippy, { type Instance as TippyInstance } from "tippy.js"

import "tippy.js/dist/tippy.css"
import "./input.css"

import { useMentions } from "@/hooks/use-mentions"
import useWorkspace from "@/hooks/use-workspace"
import DOMPurify from "dompurify"
import { marked } from "marked"

import { debouncedFetchMentionItems, SuggestionList, type MentionItem } from "./suggestion-list"

export function removeMentionsById(editor: any, id: MentionItem["id"]): number {
  const { state, view } = editor
  const tr = state.tr
  const ranges: Array<[number, number]> = []

  state.doc.descendants((node: any, pos: number) => {
    if (node.type?.name === "mention" && node.attrs?.id === id) {
      ranges.push([pos, pos + node.nodeSize])
    }
    return true
  })

  // delete from the end so positions don't shift
  for (let i = ranges.length - 1; i >= 0; i--) {
    const [from, to] = ranges[i]
    tr.delete(from, to)
  }
  if (ranges.length) view.dispatch(tr)
  return ranges.length // how many mentions were removed
}

type Props = {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  onKeyDown?: (e: KeyboardEvent) => void
  setMentions?: (mentions: MentionItem[]) => void
}

export default function ComposeInput({ value, onValueChange, onKeyDown, placeholder, setMentions }: Props) {
  const { openTab } = useWorkspace()
  const isMentionOpenRef = useRef(false)
  const currentItemsRef = useRef<MentionItem[]>([])
  const MentionExt = Mention.extend({
    priority: 300,
    addAttributes() {
      return {
        id: { default: null },
        label: { default: null },
      }
    },
  }).configure({
    HTMLAttributes: { class: "mention" },
    suggestion: {
      char: "@",
      allowSpaces: true,
      // Filter dummy users
      items: async ({ query }) => {
        const q = query.trim()
        try {
          const results = await debouncedFetchMentionItems(q)
          // Force the popup to open even if backend returns nothing
          currentItemsRef.current = results.length
            ? results
            : [{ id: "__no_results__", label: "No results found...", path: "", isFolder: false }]
          return currentItemsRef.current
        } catch (err) {
          // AbortError / debounced rejections / network issues
          return currentItemsRef.current.length > 0
            ? currentItemsRef.current
            : [{ id: "__no_results__", label: "No results found...", path: "", isFolder: false }]
        }
      },

      render: () => {
        let component: ReactRenderer | null = null
        let popup: TippyInstance[] | null = null
        let selectedIndex = 0

        // cache across lifecycle methods
        let currentItems: MentionItem[] = []
        let isLoading = true

        let editorRef: Editor | null = null
        let runCommand: ((item: MentionItem) => void) | null = null

        const setSelectedIndex = (i: number) => {
          selectedIndex = i
          component?.updateProps({ selectedIndex })
        }

        return {
          onStart(props) {
            isLoading = true
            isMentionOpenRef.current = true
            editorRef = props.editor
            currentItems = props.items
            runCommand = (item: MentionItem) => props.command({ id: item.id, label: item.label })

            component = new ReactRenderer(SuggestionList, {
              props: {
                items: currentItems,
                command: (item: MentionItem) => runCommand?.(item),
                selectedIndex,
                setSelectedIndex,
                isLoading,
              },
              editor: props.editor,
            })

            popup = tippy("body", {
              getReferenceClientRect: props.clientRect as any,
              appendTo: () => document.body,
              content: component.element as unknown as HTMLElement,
              showOnCreate: true,
              interactive: true,
              theme: "mention",
              trigger: "manual",
              placement: "top-start",
            })
          },

          onUpdate(props) {
            currentItems = props.items
            isLoading = false
            component?.updateProps({ items: currentItems })
            popup?.[0].setProps({ getReferenceClientRect: props.clientRect as any })
          },

          onKeyDown(props) {
            const len = currentItems.length
            if (len === 0) return false

            if (props.event.key === "ArrowDown") {
              props.event.preventDefault()
              setSelectedIndex((selectedIndex + 1) % len) // or (selectedIndex + 1) % len
              return true
            }
            if (props.event.key === "ArrowUp") {
              props.event.preventDefault()
              setSelectedIndex((selectedIndex + len - 1) % len)
              return true
            }
            if (props.event.key === "Enter") {
              props.event.preventDefault()
              const picked = currentItems[selectedIndex]
              if (!picked) return true

              runCommand?.(picked)

              return true
            }
            if (props.event.key === "Escape") {
              popup?.[0].hide()
              return true
            }
            return false
          },

          onExit() {
            isMentionOpenRef.current = false
            popup?.[0].destroy()
            popup = null
            component?.destroy()
            component = null
            editorRef = null
            runCommand = null
            currentItems = []
          },
        }
      },
    },
  })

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
        const cleanHTML = DOMPurify.sanitize(html)
        return view.pasteHTML(cleanHTML)
      },
      handleKeyDown(_view, event) {
        if (isMentionOpenRef.current) {
          return false
        }
        onKeyDown?.(event)
      },
      handleClick(view, _pos, event) {
        const el = (event.target as HTMLElement)?.closest(".mention") as HTMLElement | null
        if (!el) return false

        // Find the mention node in the editor
        const pos = view.posAtDOM(el, 0)
        const node = view.state.doc.nodeAt(pos)

        if (node && node.type.name === "mention") {
          const documentId = node.attrs.id
          openTab({ documentId })
          event.preventDefault()
          return true
        }

        return false
      },
    },
  })
  useMentions(editor, (mentions) => setMentions?.(mentions))

  useEffect(() => {
    if (!editor) {
      return
    }

    const pos = editor.state.selection.anchor
    editor?.chain().setContent(value, false, { preserveWhitespace: "full" }).setTextSelection(pos).run()
  }, [editor, value])

  return (
    <EditorContent
      className="px-3 py-2 min-h-[3lh] max-h-[10lh] overflow-scroll min-w-full text-sm text-black prose prose-li:my-0 prose-p:my-1 prose-headings:mb-2 prose-headings:mt-0 prose-ul:mt-0 prose-ol:mt-0 relative prose-li:marker:text-black"
      editor={editor}
    />
  )
}
