import { useEffect, useState } from "react"
import { useEditorStore } from "@/hooks/use-editor-store"
import type { AIChangesStorage } from "@/tiptap/extensions/AIChanges"
import { getChange, getChanges } from "@/tiptap/extensions/AIChanges/utils"
import { IconCheck, IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react"
import { Editor, useCurrentEditor, type Range } from "@tiptap/react"

import { Button } from "../ui/button"

export default function AIEditNavigation() {
  const [counter, setCounter] = useState(0)
  const { editor } = useCurrentEditor()
  const [edits, setEdits] = useState<Range[]>([])
  const { documentStatus } = useEditorStore()

  function cleanup() {
    setEdits([])
    setCounter(0)
  }

  function update({ editor }: { editor: Editor }) {
    let edits = Object.values((editor.storage.aiChanges as AIChangesStorage).changes)
      .map((meta) => meta.range)
      .filter((range) => range !== undefined)

    if (edits.length === 0) {
      edits = getChanges(editor.state)
        .map((id) => getChange(editor.state, id))
        .filter((range) => range !== null)
    }

    if (counter >= edits.length) {
      setCounter(0)
    }
    setEdits(edits)
  }

  useEffect(() => {
    editor?.on("update", update)
    editor?.on("destroy", cleanup)
    return () => {
      editor?.off("update", update)
      editor?.off("destroy", cleanup)
    }
  }, [editor])

  // on tab switch, loadDocument()'s setContent() doesn't emit update event, so we need to update manually
  useEffect(() => {
    if (documentStatus?.status === "loaded" && editor) {
      update({ editor })
    }
  }, [documentStatus, editor])

  function scrollToEdit(index: number) {
    editor?.commands.focus(edits[index].from, { scrollIntoView: true })
  }

  if (!edits.length) {
    return null
  }

  if (!editor) {
    return null
  }

  return (
    <div
      data-testid="edit-tool-navigation"
      id="accept-reject-edits-button"
      className="flex items-center gap-2 absolute bottom-12 left-1/2 -translate-x-1/2 bg-white rounded-xl p-2 tabular-nums animate-in slide-in-from-bottom fade-in transition-all select-none shadow-[0px_10px_20px_rgba(0,_0,_0,_0.05)] border border-black/10 z-50">
      <Button
        data-testid="edit-tool-reject-all"
        variant="ghost"
        className="tracking-tight text-[#EC6060] border border-[#F8D2D2] text-xs hover:bg-red-600 hover:text-white px-2 h-8 gap-1"
        onClick={() => editor.commands.rejectAllChanges()}>
        <IconX />
        Reject All
      </Button>
      <div className="flex items-center">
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
      </div>
      <Button
        data-testid="edit-tool-accept-all"
        id="accept-all-edits-button"
        variant="ghost"
        className="tracking-tight bg-[#DFF7DF] text-[#3D663D] text-xs hover:bg-green-600 hover:text-white px-2 h-8 gap-1"
        onClick={() => editor.commands.acceptAllChanges()}>
        <IconCheck />
        Accept All
      </Button>
    </div>
  )
}
