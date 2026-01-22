import type { Range } from "@tiptap/core"
import { Plugin, PluginKey } from "prosemirror-state"
import { Decoration, DecorationSet, EditorView } from "prosemirror-view"

import { cmToPixels } from "@/lib/docx/utils"
import { applySuggestions, revertSuggestions } from "./internal"
import { getChange, getChanges, mergeRanges } from "./utils"

const pluginKey = new PluginKey<{ decorations: DecorationSet }>("hoverActionPlugin")

function createDecoration(view: EditorView, range: Range) {
  const editorRect = view.dom.getBoundingClientRect()
  const node = view.domAtPos(range.to - 1).node as HTMLElement
  let rect = node.getBoundingClientRect()

  if (node instanceof HTMLTableElement) {
    // table has display contents so can't fetch it's client rect
    // use it's last row as reference
    const tableRow = node.rows.item(node.rows.length - 1)
    if (tableRow) {
      rect = tableRow?.getBoundingClientRect()
    }
  }

  const deco = Decoration.widget(
    range.to - 1,
    () => {
      const container = document.createElement("div")
      container.className =
        "hover-actions z-100 absolute bg-transparent rounded-md text-xs flex gap-1 py-2 font-inter animate-in slide-in-from-top-20 fade-in ease-out font-normal -translate-x-1/2"
      if (node instanceof HTMLTableRowElement) {
        // table row has position: relative in them so adjust accordingly
        container.style.top = "100%"
        container.style.left = `${rect.left}px`
      } else {
        container.style.top = `${rect.top - editorRect.top + rect.height}px`
        container.style.left = `${rect.left + cmToPixels(view.state.doc.attrs.marginLeft)}px`
      }
      container.style.marginLeft = `calc(-1 * (${node.style.marginLeft || 0} + ${node.style.paddingLeft || 0}))`
      const btnClass = "tracking-tight text-xs px-2 h-6 rounded-lg"

      const accept = document.createElement("button")

      accept.textContent = "Accept"
      accept.className = `${btnClass} bg-[#DFF7DF] text-[#3D663D] hover:bg-green-600 hover:text-white transition-colors`

      accept.onclick = () => {
        applySuggestions(range.from, range.to)(view.state, view.dispatch)
        view.dispatch(view.state.tr.setMeta(pluginKey, { decorations: DecorationSet.empty }))
      }

      const reject = document.createElement("button")
      reject.textContent = "Reject"
      reject.className = `${btnClass} text-[#EC6060] border border-[#F8D2D2] hover:bg-red-600 hover:text-white bg-white transition-colors`

      reject.onclick = () => {
        revertSuggestions(range.from, range.to)(view.state, view.dispatch)
        view.dispatch(view.state.tr.setMeta(pluginKey, { decorations: DecorationSet.empty }))
      }

      container.append(accept, reject)
      return container
    },
    { side: 1 },
  )

  return DecorationSet.create(view.state.doc, [deco])
}

export const acceptRejectPlugin = () =>
  new Plugin({
    key: pluginKey,

    state: {
      init() {
        return { decorations: DecorationSet.empty }
      },
      apply(tr, value) {
        const meta = tr.getMeta(pluginKey)
        if (meta) return meta
        if (tr.docChanged) return { decorations: value.decorations.map(tr.mapping, tr.doc) }
        return value
      },
    },

    props: {
      decorations(state) {
        return this.getState(state)?.decorations
      },

      handleDOMEvents: {
        mousemove(view, event) {
          const target = event.target as HTMLElement
          const actions = target.closest(".hover-actions")

          if (actions) {
            return false
          }

          const { pos = 0 } = view.posAtCoords({ left: event.x, top: event.y }) ?? {}

          const activeChanges = getChanges(view.state).map((id) => getChange(view.state, id))

          const hoveredChange = mergeRanges(activeChanges).find((range) => range && range.from < pos && pos < range.to)

          let decorations = DecorationSet.empty

          if (hoveredChange) {
            const existingDecorations =
              pluginKey.getState(view.state)?.decorations.find(hoveredChange.from - 1, hoveredChange.to - 1) ?? []
            if (existingDecorations?.length > 0) {
              return false
            }
            decorations = createDecoration(view, hoveredChange)
          }

          view.dispatch(view.state.tr.setMeta(pluginKey, { decorations }))
          return false
        },
        mouseleave(view) {
          view.dispatch(view.state.tr.setMeta(pluginKey, { decorations: DecorationSet.empty }))
          return false
        },
      },
    },
  })
