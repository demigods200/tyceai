import { useEffect, useState } from "react"
import { IconChevronDown, IconChevronUp, IconX } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"
import { getMatchHighlights } from "prosemirror-search"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function FindReplace() {
  const { editor } = useCurrentEditor()
  const [search, setSearch] = useState("")
  const [replace, setReplace] = useState(undefined)
  const { showSearch, active, total } =
    useEditorState({
      editor,
      selector({ editor }) {
        if (!editor) {
          return {}
        }

        const { from, to } = editor.state.selection
        const [current] = getMatchHighlights(editor.state).find(from, to)
        const all = getMatchHighlights(editor.state).find(0, editor.$doc.size)
        const currentIdx = all.findIndex((dec) => dec.from === current?.from && dec.to === current?.to)
        return {
          showSearch: editor?.storage.findReplace.showSearch ?? false,
          total: all.length,
          active: currentIdx + 1,
        }
      },
    }) ?? {}

  useEffect(() => {
    editor?.commands.setSearchQuery({ search, replace })
  }, [search, replace])

  if (!showSearch) {
    return null
  }

  return (
    <div className="absolute top-0 right-0 flex gap-2 m-4 items-center bg-white p-2 border rounded-md animate-in fade-in slide-in-from-top-20">
      <div className="relative border border-neutral-200 rounded-md flex items-center pr-3 w-72">
        <Input
          type="text"
          className="focus:ring-0! focus:ring-transparent! focus:ring-offset-0! border-none pr-2"
          value={search}
          autoFocus
          placeholder="Find in document"
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
        {total !== undefined && (
          <span className="text-xs text-neutral-500 tabular-nums select-none text-nowrap mt-0.5">
            {total > 0 ? (active > 0 ? `${active}/${total}` : `${total} Match${total > 1 ? "es" : ""}`) : "No Match"}
          </span>
        )}
      </div>
      <Button
        size="icon"
        variant="ghost"
        className="size-8 min-w-8"
        disabled={total === 0}
        onClick={() => editor?.chain().focus().findNext().scrollIntoView().blur().run()}>
        <IconChevronDown />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="size-8 min-w-8"
        disabled={total === 0}
        onClick={() => editor?.chain().focus().findPrev().scrollIntoView().blur().run()}>
        <IconChevronUp />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="size-8 min-w-8"
        onClick={() => editor?.chain().setSearchQuery({ search: "" }).hideSearch().run()}>
        <IconX />
      </Button>
    </div>
  )
}
