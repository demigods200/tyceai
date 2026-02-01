import { computePosition, flip, offset, shift } from "@floating-ui/dom"
import Mention from "@tiptap/extension-mention"
import { ReactRenderer } from "@tiptap/react"

import {
  debouncedFetchMentionItems,
  SuggestionList,
  type MentionItem,
} from "../../../components/chat/compose/suggestion-list"

type MentionNodeAttrs = {
  id?: string | null
  label?: string | null
  path?: string | null
  isLongDocument?: boolean | null
  isFolder?: boolean | null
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
        parseHTML: (el: HTMLElement): MentionNodeAttrs["id"] => {
          // First try data-id attribute (for native Tiptap mentions)
          const dataId = el.getAttribute("data-id")
          if (dataId) return dataId

          // Then try href (for mentions from markdown)
          if (el.tagName === "A") {
            const href = el.getAttribute("href")
            if (href?.startsWith("tyce://mention/")) {
              // Strip query parameters when extracting ID
              const urlWithoutProtocol = href.replace("tyce://mention/", "")
              const idPart = urlWithoutProtocol.split("?")[0]
              return decodeURIComponent(idPart)
            }
          }
          return null
        },
        renderHTML: (attrs: MentionNodeAttrs): Record<string, string> =>
          attrs.id ? { "data-id": String(attrs.id) } : {},
      },

      label: {
        default: null as MentionNodeAttrs["label"],
        parseHTML: (el: HTMLElement): MentionNodeAttrs["label"] => {
          // First try data-label attribute (for existing mentions)
          const dataLabel = el.getAttribute("data-label")
          if (dataLabel) return dataLabel

          // Then try text content (for mentions from markdown or spans without data-label)
          if (el.textContent) {
            const text = el.textContent.trim().replace(/^@/, "")
            if (text.includes("/")) {
              return text.split("/").filter(Boolean).pop() || text
            }
            return text || null
          }
          return null
        },
        renderHTML: (attrs: MentionNodeAttrs): Record<string, string> =>
          attrs.label ? { "data-label": String(attrs.label) } : {},
      },

      path: {
        default: null as MentionNodeAttrs["path"],
        parseHTML: (el: HTMLElement): MentionNodeAttrs["path"] => {
          const dataPath = el.getAttribute("data-path")
          if (dataPath) return dataPath

          if (el.tagName === "A" && el.textContent) {
            const text = el.textContent.trim().replace(/^@/, "")
            if (text.includes("/")) {
              return text
            }
          }
          return null
        },
        renderHTML: (attrs: MentionNodeAttrs): Record<string, string> =>
          attrs.path ? { "data-path": String(attrs.path) } : {},
      },

      isLongDocument: {
        default: false as MentionNodeAttrs["isLongDocument"],
        parseHTML: (el: HTMLElement): boolean => {
          // Try data attribute first (for native HTML)
          const dataAttr = el.getAttribute("data-is-long-document")
          if (dataAttr === "true") return true

          // Try URL query parameter (for markdown links)
          if (el.tagName === "A") {
            const href = el.getAttribute("href")
            if (href?.startsWith("tyce://mention/")) {
              try {
                const url = new URL(href.replace("tyce://", "https://"))
                return url.searchParams.get("isLongDocument") === "true"
              } catch {
                return false
              }
            }
          }
          return false
        },
        renderHTML: (attrs: MentionNodeAttrs): Record<string, string> =>
          attrs.isLongDocument ? { "data-is-long-document": "true" } : {},
      },

      isFolder: {
        default: false as MentionNodeAttrs["isFolder"],
        parseHTML: (el: HTMLElement): boolean => {
          const dataAttr = el.getAttribute("data-is-folder")
          if (dataAttr === "true") return true

          if (el.tagName === "A") {
            const href = el.getAttribute("href")
            if (href?.startsWith("tyce://mention/")) {
              try {
                const url = new URL(href.replace("tyce://", "https://"))
                return url.searchParams.get("isFolder") === "true"
              } catch {
                return false
              }
            }
          }
          return false
        },
        renderHTML: (attrs: MentionNodeAttrs): Record<string, string> =>
          attrs.isFolder ? { "data-is-folder": "true" } : {},
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'a[href^="tyce://mention/"]',
      },
      {
        tag: 'span[data-type="mention"]',
      },
    ]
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
      let fuzzyItems: MentionItem[] = []

      let runCommand: ((item: MentionItem) => void) | null = null
      let clickOutsideHandler: ((event: MouseEvent) => void) | null = null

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

      const cleanup = () => {
        if (clickOutsideHandler) {
          document.removeEventListener("mousedown", clickOutsideHandler)
          clickOutsideHandler = null
        }
        if (popup) {
          delete popup.dataset.active
          popup.classList.remove("visible")
          setTimeout(() => {
            if (popup && popup.parentNode) {
              popup.parentNode.removeChild(popup)
            }
            popup = null
          }, 150)
        }
        component?.destroy()
        component = null
        runCommand = null
        currentItems = []
        fuzzyItems = []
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

      const getItems = (items: MentionItem[]) => {
        if (items.length === 0) return []
        if (items[0].id === "__no_results__" || items[0].id === "__aborted__") return []
        return items
      }

      return {
        onStart(props) {
          currentItems = getItems(props.items)
          runCommand = (item: MentionItem) =>
            props.command({
              id: item.id,
              label: item.label,
              path: item.path,
              isLongDocument: item.isLongDocument,
              isFolder: item.isFolder,
            } as any)

          component = new ReactRenderer(SuggestionList, {
            props: {
              items: currentItems,
              command: (item: MentionItem) => runCommand?.(item),
              selectedIndex,
              setSelectedIndex,
              isLoading: true,
            },
            editor: props.editor,
          })

          popup = document.createElement("div")
          popup.className = "mention-popup"
          popup.dataset.active = "true"
          popup.appendChild(component.element)
          document.body.appendChild(popup)

          // Add click outside handler
          clickOutsideHandler = (event: MouseEvent) => {
            if (popup && !popup.contains(event.target as Node)) {
              cleanup()
            }
          }
          // Use mousedown instead of click to intercept before other handlers
          document.addEventListener("mousedown", clickOutsideHandler)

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

        onBeforeUpdate(props) {
          const fuzzyMatch = (items: MentionItem[], query: string) => {
            return items.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()))
          }

          const selectedDocumentId = fuzzyItems[selectedIndex]?.id || currentItems[selectedIndex]?.id
          fuzzyItems = fuzzyMatch(currentItems, props.query.trim())
          const newIndex = fuzzyItems.findIndex((item) => item.id === selectedDocumentId)
          if (newIndex !== -1) {
            setSelectedIndex(newIndex)
          }
          component?.updateProps({ items: fuzzyItems, isLoading: true, selectedIndex })
          runCommand = (item: MentionItem) =>
            props.command({
              id: item.id,
              label: item.label,
              path: item.path,
              isLongDocument: item.isLongDocument,
              isFolder: item.isFolder,
            } as any)
          updatePosition(props.clientRect)
        },

        onUpdate(props) {
          if (props.items.length === 0) {
            return
          }
          // Update runCommand with latest props (especially range)
          runCommand = (item: MentionItem) =>
            props.command({
              id: item.id,
              label: item.label,
              path: item.path,
              isLongDocument: item.isLongDocument,
              isFolder: item.isFolder,
            } as any)
          const selectedDocumentId = currentItems[selectedIndex]?.id
          currentItems = getItems(props.items)
          fuzzyItems = []
          component?.updateProps({ items: currentItems, isLoading: false })
          const newIndex = currentItems.findIndex((item) => item.id === selectedDocumentId)
          if (newIndex !== -1) {
            setSelectedIndex(newIndex)
          } else if (currentItems.length > 0) {
            // Reset to first item if previous selection not found
            setSelectedIndex(0)
          }
          updatePosition(props.clientRect)
        },

        onKeyDown(props) {
          const len = currentItems.length
          if (len === 0) return false

          if (props.event.key === "ArrowDown") {
            props.event.preventDefault()
            setSelectedIndex((selectedIndex + 1) % len)
            return true
          }
          if (props.event.key === "ArrowUp") {
            props.event.preventDefault()
            setSelectedIndex((selectedIndex + len - 1) % len)
            return true
          }
          if (props.event.key === "Enter" || props.event.key === "Tab") {
            props.event.stopPropagation()
            props.event.preventDefault()
            const picked = fuzzyItems.length > 0 ? fuzzyItems[selectedIndex] : currentItems[selectedIndex]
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
          cleanup()
        },
      }
    },
  },
})
