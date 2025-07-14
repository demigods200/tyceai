import { computePosition, flip, shift } from "@floating-ui/dom"
import { type MentionNodeAttrs } from "@tiptap/extension-mention"
import { posToDOMRect, ReactRenderer, type Editor } from "@tiptap/react"
import { type SuggestionOptions } from "@tiptap/suggestion"

import { suggestionItems, type SuggestionItem } from "./options"
import { SuggestionPopup } from "./popup"

const updatePosition = (editor: Editor, element: HTMLElement, update = false) => {
  const virtualElement = {
    getBoundingClientRect: () => posToDOMRect(editor.view, editor.state.selection.from, editor.state.selection.to),
  }

  computePosition(virtualElement, element, {
    placement: "top-start",
    strategy: "absolute",
    middleware: [shift(), flip()],
  }).then(({ x, y, strategy }) => {
    element.style.width = "max-content"
    element.style.position = strategy
    if (!update) {
      element.style.left = `${x}px`
    }
    element.style.top = `${y}px`
  })
}

const suggestion: Omit<SuggestionOptions<SuggestionItem, MentionNodeAttrs>, "editor"> = {
  char: "@",
  items({ query }) {
    return suggestionItems.filter((item) => item.label.toLowerCase().startsWith(query.toLowerCase()))
  },
  render: () => {
    let component!: ReactRenderer<any, Record<string, any>>

    return {
      onStart: (props) => {
        const component = new ReactRenderer(SuggestionPopup, {
          props,
          editor: props.editor,
        })

        if (!props.clientRect) {
          return
        }

        ;(component.element as HTMLElement).style.position = "absolute"
        document.getElementById("rich-compose")?.insertAdjacentElement("afterend", component.element)
        updatePosition(props.editor, component.element as HTMLElement)
      },

      onUpdate(props) {
        component.updateProps(props)

        if (!props.clientRect) {
          return
        }

        updatePosition(props.editor, component.element as HTMLElement, true)
      },

      onKeyDown(props) {
        if (props.event.key === "Escape") {
          component.destroy()

          return true
        }

        return component.ref?.onKeyDown(props)
      },

      onExit() {
        component.element.remove()
        component.destroy()
      },
    }
  },
}

export default suggestion
