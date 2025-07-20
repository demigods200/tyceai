import { useEffect, useImperativeHandle, useState } from "react"
import { type MentionNodeAttrs } from "@tiptap/extension-mention"
import { type SuggestionProps } from "@tiptap/suggestion"

import { Button } from "@/components/ui/button"
import type { SuggestionItem } from "./options"

type Props = SuggestionProps<SuggestionItem, MentionNodeAttrs> & { ref: React.RefObject<any> }

export function SuggestionPopup(props: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0)

  const selectItem = (index: number) => {
    const item = props.items[index]

    if (item) {
      props.command({ id: item.label })
    }
  }

  const upHandler = () => {
    setSelectedIndex((selectedIndex + props.items.length - 1) % props.items.length)
  }

  const downHandler = () => {
    setSelectedIndex((selectedIndex + 1) % props.items.length)
  }

  const enterHandler = () => {
    selectItem(selectedIndex)
  }

  useEffect(() => setSelectedIndex(0), [props.items])

  useImperativeHandle(props.ref, () => ({
    onKeyDown: ({ event }: { event: KeyboardEvent }) => {
      if (event.key === "ArrowUp") {
        upHandler()
        return true
      }

      if (event.key === "ArrowDown") {
        downHandler()
        return true
      }

      if (event.key === "Enter") {
        enterHandler()
        return true
      }

      return false
    },
  }))

  const onSelect = (path: string) => {
    if (path) {
      props.command({ id: path })
    }
  }

  return (
    <div className="p-1 gap-1 rounded-xl flex flex-col w-max z-50 border border-neutral-200 bg-white text-neutral-950 shadow-md outline-hidden">
      {props.items.length ? (
        props.items.map((item) => <item.component key={item.label} onSelect={onSelect} />)
      ) : (
        <Button variant="ghost" className="p-1.5 rounded-md h-8 justify-start">
          No result
        </Button>
      )}
    </div>
  )
}
