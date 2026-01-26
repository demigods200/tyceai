import { useEffect, useState } from "react"
import { IconChevronDown, IconChevronUp, IconDots, IconX } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"
import { ReplaceAllIcon, ReplaceIcon } from "lucide-react"
import { getMatchHighlights } from "prosemirror-search"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Toggle } from "../ui/toggle"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip"

export default function FindReplace() {
  const { editor } = useCurrentEditor()
  const [search, setSearch] = useState("")
  const [replace, setReplace] = useState<string>()
  const [showReplace, setShowReplace] = useState(false)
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
    <TooltipProvider>
      <div className="absolute top-0 right-0 m-4 bg-white p-2 border rounded-md animate-in fade-in slide-in-from-top-20 space-y-2 z-2">
        <div className="flex gap-2 items-center">
          <div className="relative border border-neutral-200 rounded-md flex items-center pr-3 w-72">
            <Input
              type="text"
              className="focus:ring-0! focus:ring-transparent! focus:ring-offset-0! border-none pr-2"
              value={search}
              autoFocus
              placeholder="Find in document"
              onChange={(e) => setSearch(e.currentTarget.value)}
              onKeyUp={(e) => {
                if (e.key === "Escape") {
                  editor?.chain().focus().setSearchQuery({ search: "" }).hideSearch().run()
                  setShowReplace(false)
                }
              }}
            />
            {total !== undefined && search !== "" && (
              <span className="text-xs text-neutral-500 tabular-nums select-none text-nowrap mt-0.5">
                {total > 0
                  ? active > 0
                    ? `${active}/${total}`
                    : `${total} Match${total > 1 ? "es" : ""}`
                  : "No Match"}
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
          <Tooltip>
            <Toggle pressed={showReplace} onPressedChange={setShowReplace} className="size-8 min-w-8" asChild>
              <TooltipTrigger>
                <IconDots />
              </TooltipTrigger>
            </Toggle>
            <TooltipContent side="bottom">More</TooltipContent>
          </Tooltip>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 min-w-8"
            onClick={() => {
              editor?.chain().setSearchQuery({ search: "" }).hideSearch().run()
              setShowReplace(false)
            }}>
            <IconX />
          </Button>
        </div>
        {showReplace && (
          <div className="flex gap-2 items-center animate fade-in slide-in-from-top">
            <Input
              type="text"
              className="focus:ring-0! focus:ring-transparent! focus:ring-offset-0! pr-2 border border-neutral-200 rounded-md w-72"
              value={replace}
              autoFocus
              placeholder="Replace"
              onChange={(e) => setReplace(e.currentTarget.value)}
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  disabled={active === 0}
                  onClick={() => editor?.chain().focus().replace().findNext().blur().run()}>
                  <ReplaceIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Replace</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  disabled={total === 0}
                  onClick={() => editor?.commands.replaceAll()}>
                  <ReplaceAllIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Replace All</TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}
