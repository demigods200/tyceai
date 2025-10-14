import { computePosition, flip, offset, shift } from "@floating-ui/dom"
import Mention from "@tiptap/extension-mention"
import { ReactRenderer } from "@tiptap/react"

import "./input.css"

import { debouncedFetchMentionItems, SuggestionList, type MentionItem } from "./suggestion-list"

type MentionNodeAttrs = {
  id?: string | null
  label?: string | null
  // Allow extra attrs TipTap/parent might add:
  [key: string]: unknown
}

export const MentionExt = Mention.extend({
  priority: 300,
  addAttributes() {
    const parentAttrs = (typeof this.parent?.() === "function" ? this.parent() : {}) as Record<
      string,
      {
        default?: unknown
        renderHTML?: (attrs: Record<string, unknown>) => Record<string, string>
        parseHTML?: (el: HTMLElement) => unknown
      }
    >

    return {
      ...parentAttrs,

      id: {
        default: null as MentionNodeAttrs["id"],
        parseHTML: (el: HTMLElement): MentionNodeAttrs["id"] => el.getAttribute("data-id"),
        renderHTML: (attrs: MentionNodeAttrs): Record<string, string> =>
          attrs.id ? { "data-id": String(attrs.id) } : {},
      },

      label: {
        default: null as MentionNodeAttrs["label"],
        parseHTML: (el: HTMLElement): MentionNodeAttrs["label"] => el.getAttribute("data-label"),
        renderHTML: (attrs: MentionNodeAttrs): Record<string, string> =>
          attrs.label ? { "data-label": String(attrs.label) } : {},
      },
    }
  },
}).configure({
  HTMLAttributes: { class: "mention" },
  suggestion: {
    char: "@",
    allowSpaces: true,
    items: async ({ query }) => {
      const q = query.trim()
      try {
        const results = await debouncedFetchMentionItems(q)
        return results.length
          ? results
          : [{ id: "__no_results__", label: "No results found...", path: "", isFolder: false }]
      } catch (error) {
        return [{ id: "__aborted__", label: "__aborted__", path: "", isFolder: false }]
      }
    },

    render: () => {
      let component: ReactRenderer | null = null
      let popup: HTMLDivElement | null = null
      let selectedIndex = 0

      // cache across lifecycle methods
      let currentItems: MentionItem[] = []

      let runCommand: ((item: MentionItem) => void) | null = null

      const setSelectedIndex = (i: number) => {
        selectedIndex = i
        component?.updateProps({ selectedIndex })

        // Handle scrolling to keep selected item visible
        if (popup) {
          const selectedEl = popup.querySelector<HTMLButtonElement>(`[data-idx="${i}"]`)
          if (selectedEl) {
            selectedEl.scrollIntoView({ block: "nearest" })
          }
        }
      }

      const updatePosition = async (clientRect: any) => {
        if (!popup || !clientRect) return

        const rect = clientRect()
        if (!rect) return

        const virtualElement = {
          getBoundingClientRect: () => rect,
        }

        const { x, y } = await computePosition(virtualElement, popup, {
          placement: "top-start",
          strategy: "fixed",
          middleware: [offset(8), flip(), shift({ padding: 8 })],
        })

        popup.style.left = `${x}px`
        popup.style.top = `${y}px`
      }

      return {
        onStart(props) {
          currentItems = props.items
          runCommand = (item: MentionItem) => props.command({ id: item.id, label: item.label })

          component = new ReactRenderer(SuggestionList, {
            props: {
              items: currentItems,
              command: (item: MentionItem) => runCommand?.(item),
              selectedIndex,
              setSelectedIndex,
            },
            editor: props.editor,
          })

          popup = document.createElement("div")
          popup.className = "mention-popup"
          popup.appendChild(component.element)
          document.body.appendChild(popup)

          // wait until clientRect() is ready before making it visible
          const tick = async () => {
            const rect = props.clientRect?.()
            if (rect) {
              // Wait one more frame to ensure DOM layout is complete
              await new Promise((resolve) => requestAnimationFrame(resolve))
              await updatePosition(props.clientRect)
              popup?.classList.add("visible")
            } else {
              requestAnimationFrame(tick)
            }
          }
          requestAnimationFrame(tick)
        },

        onUpdate(props) {
          if (props.items.length === 0) {
            return
          }
          // Update runCommand with latest props (especially range)
          runCommand = (item: MentionItem) => props.command({ id: item.id, label: item.label })

          currentItems = props.items
          component?.updateProps({ items: currentItems })
          updatePosition(props.clientRect)
        },

        onKeyDown(props) {
          console.log("onKeyDown", props.event.key)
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
            console.log("enter")
            console.log("selectedIndex", selectedIndex)
            console.log("currentItems", currentItems)
            props.event.stopPropagation()
            props.event.preventDefault()
            const picked = currentItems[selectedIndex]
            if (!picked) return true

            runCommand?.(picked)

            return true
          }
          if (props.event.key === "Escape") {
            if (popup) {
              popup.style.display = "none"
            }
            return true
          }
          return false
        },

        onExit() {
          if (popup) {
            popup.classList.remove("visible")
            setTimeout(() => {
              if (popup && popup.parentNode) {
                popup.parentNode.removeChild(popup)
              }
              popup = null
            }, 150) // Match transition duration
          }
          component?.destroy()
          component = null
          runCommand = null
          currentItems = []
        },
      }
    },
  },
})
