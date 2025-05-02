import { useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import { acceptAllAIEdit, rejectAllAIEdit } from "@/tiptap/extensions/AIEdit/AIEditPlugin"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"
import { NodePos } from "@tiptap/core"

import { Button } from "../ui/button"

export default function AIEditNavigation() {
  const [counter, setCounter] = useState(0)
  const editor = useEditorStore(({ editor }) => editor)
  const [edits, setEdits] = useState<NodePos[]>([])

  editor?.on("update", ({ editor }) => {
    const edits = editor.$doc.querySelectorAll("AIEdit")
    if (counter >= edits.length) {
      setCounter(0)
    }
    setEdits(edits)
  })

  function scrollToEdit(index: number) {
    const dom = document.getElementById(edits[index].attributes["data-ai-edit-id"])
    dom.scrollIntoView({ block: "start" })
    dom.focus()
  }

  if (!edits.length) {
    return null
  }

  return (
    <div className="flex items-center gap-2 absolute bottom-0 mb-12 left-1/2 -translate-x-1/2 bg-white shadow-lg rounded-xl p-2 tabular-nums animate-in slide-in-from-bottom fade-in transition-all select-none">
      <Button
        variant="ghost"
        className="bg-red-300 text-red-950 text-xs hover:bg-red-600 hover:text-white px-2 h-8"
        onClick={() => rejectAllAIEdit(editor)}>
        Reject All
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="size-8"
        onClick={(e) => {
          e.preventDefault()
          if (counter === 0) {
            scrollToEdit(edits.length - 1)
            setCounter(edits.length - 1)
          } else {
            scrollToEdit(counter - 1)
            setCounter((c) => c - 1)
          }
        }}>
        <IconChevronLeft />
      </Button>
      <Button
        variant="link"
        className="px-0 size-8"
        onClick={(e) => {
          e.preventDefault()
          scrollToEdit(counter)
        }}>
        {counter + 1}/{edits.length}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="size-8"
        onClick={(e) => {
          e.preventDefault()
          if (counter < edits.length - 1) {
            scrollToEdit(counter + 1)
            setCounter((c) => c + 1)
          } else {
            scrollToEdit(0)
            setCounter(0)
          }
        }}>
        <IconChevronRight />
      </Button>
      <Button
        variant="ghost"
        className="bg-green-300 text-green-950 text-xs hover:bg-green-600 hover:text-white px-2 h-8"
        onClick={() => acceptAllAIEdit(editor)}>
        Accept All
      </Button>
    </div>
  )
}
