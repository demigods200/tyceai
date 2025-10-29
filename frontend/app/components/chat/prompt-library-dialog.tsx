import { useEffect, useMemo, useRef, useState } from "react"
import { IconDeviceFloppy, IconPlus, IconSearch, IconTrash, IconX } from "@tabler/icons-react"
import dayjs from "dayjs"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { Textarea } from "../ui/textarea"

export type LibraryMode = "snippets" | "styles"

export type LibraryItem = {
  id: string | number
  title: string
  content?: string
  updatedAt: string
}

export default function PromptLibraryDialog({
  mode,
  open,
  onOpenChange,
  items,
  loading = false,
  onInsert,
  onSave,
  onCreate,
  onRename,
  onDelete,
}: {
  mode: LibraryMode
  open: boolean
  onOpenChange: (open: boolean) => void
  items: LibraryItem[]
  loading?: boolean
  onInsert?: (item: LibraryItem) => void
  onSave?: (item: LibraryItem, { title, content }: { title: string; content?: string }) => void
  onCreate?: () => void
  onRename?: (item: LibraryItem, newTitle: string) => void
  onDelete?: (item: LibraryItem) => void
}) {
  const [q, setQ] = useState("")

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase()
    if (!query) return items
    return items.filter(
      (i) => i.title.toLowerCase().includes(query) || (i.content?.toLowerCase().includes(query) ?? false),
    )
  }, [items, q])

  const title = mode === "snippets" ? "Prompt Library" : "Styles"
  const subtitle =
    mode === "snippets"
      ? "Manage and select your frequently used prompts."
      : "Manage styles that auto-apply to your messages."

  const showSkeletons = loading && items.length === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <TooltipProvider>
        <DialogContent className="max-w-xl p-0 sm:max-h-[85vh]" aria-busy={loading}>
          <DialogHeader className="px-6 pt-6">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-2xl">{title}</DialogTitle>
                <DialogDescription>{subtitle}</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="px-6 pb-6 space-y-4 overflow-hidden">
            <div className="flex flex-col justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                className="w-fit pl-2 gap-0 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset]"
                onClick={onCreate}
                disabled={loading}>
                <IconPlus className="h-4 w-4 mr-2" />
                {mode === "snippets" ? "Prompt" : "Style"}
              </Button>

              <div className="relative w-64">
                <IconSearch
                  color="gray"
                  className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                />
                <Input
                  placeholder={mode === "snippets" ? "Search prompts" : "Search styles"}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="pl-8 rounded-full"
                />
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-[minmax(0,1fr)_auto] px-8 text-sm font-medium text-muted-foreground">
              <div>Name</div>
              <div className="text-right pr-2">Last Updated</div>
            </div>

            <ScrollArea className="h-[60vh] md:h-[420px] pr-2 min-h-32">
              <ul className="px-2 pb-2">
                {showSkeletons ? (
                  <SkeletonList rows={6} />
                ) : filtered.length > 0 ? (
                  filtered.map((item) => (
                    <PromptRow
                      key={item.id}
                      mode={mode}
                      item={item}
                      loading={loading}
                      onSave={onSave}
                      onInsert={onInsert}
                      onRename={onRename}
                      onDelete={onDelete}
                    />
                  ))
                ) : (
                  <div className="text-sm text-muted-foreground py-12 text-center">
                    No {mode === "snippets" ? "prompts" : "styles"} found
                  </div>
                )}
              </ul>
            </ScrollArea>
          </div>
        </DialogContent>{" "}
      </TooltipProvider>
    </Dialog>
  )
}
export function PromptRow({
  mode,
  item,
  loading,
  onInsert,
  onRename,
  onDelete,
  onSave,
}: {
  mode: LibraryMode
  item: LibraryItem
  loading?: boolean
  onInsert?: (item: LibraryItem) => void
  onRename?: (item: LibraryItem, newTitle: string) => void
  onDelete?: (item: LibraryItem) => void
  onSave?: (item: LibraryItem, patch: { title: string; content?: string }) => void
}) {
  const date = dayjs().to(dayjs.utc(dayjs.utc(item.updatedAt).toISOString()).toISOString())

  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(item.title)
  const [content, setContent] = useState(item.content ?? "")
  const titleRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (editing) titleRef.current?.focus()
  }, [editing])

  useEffect(() => {
    if (!editing) {
      setTitle(item.title)
      setContent(item.content ?? "")
    }
  }, [item.id, item.title, item.content, editing])

  const handleRowClick = () => {
    if (loading) return
    setEditing(true)
  }

  const handleCancel = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    setTitle(item.title)
    setContent(item.content ?? "")
    setEditing(false)
  }

  const handleSave = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    const trimmed = title.trim() || "Untitled"
    console.log("handleSave", item, { title: trimmed, content }, onSave)
    if (onSave) {
      console.log("onSave", item, { title: trimmed, content })
      onSave(item, { title: trimmed, content })
    } else {
      onRename?.(item, trimmed)
    }
    setEditing(false)
  }

  const handleKeyDown: React.KeyboardEventHandler = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "enter") handleSave()
    if (e.key === "Escape") handleCancel()
  }

  return (
    <li className="mb-2">
      <div
        onClick={handleRowClick}
        className={cn(
          "rounded-xl border px-3 py-3",
          "hover:bg-accent/40",
          "transition-[box-shadow,background-color] duration-200 ease-out",
          !editing && "cursor-pointer",
          editing && "bg-accent/30 shadow-[0_0_0_2px_hsl(var(--primary)/0.25)]",
          loading && "opacity-70 pointer-events-none",
        )}
        role="button"
        tabIndex={0}
        aria-expanded={editing}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !editing) setEditing(true)
        }}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full min-w-0">
            <div
              className="h-7 w-7 rounded-md border flex items-center justify-center text-xs font-semibold"
              onClick={(e) => {
                e.stopPropagation()
                setEditing((prev) => !prev)
              }}>
              P
            </div>

            <div className="min-w-0 flex-1">
              {!editing ? (
                <div className="truncate font-medium">{item.title}</div>
              ) : (
                <Input
                  ref={titleRef}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onClick={(e) => e.stopPropagation()}
                  placeholder="Title"
                  className="h-8 focus-visible:outline-none!"
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="secondary" className="text-xs">
              {date}
            </Badge>

            {mode === "snippets" && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    onClick={(e) => {
                      e.stopPropagation()
                      onInsert?.(item)
                    }}
                    disabled={loading}>
                    <IconPlus className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Add to Chat</TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>

        <div
          className={cn(
            "overflow-hidden transition-[max-height,opacity] duration-200 ease-in-out",
            editing ? "max-h-[480px] opacity-100" : "max-h-0 opacity-0",
          )}>
          <div
            className={cn(
              "overflow-hidden",
              "transition-all duration-200 ease-in-out",
              editing ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1 pointer-events-none",
            )}
            aria-hidden={!editing}>
            <div className="mt-3 pl-10">
              {mode === "snippets" && (
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onClick={(e) => e.stopPropagation()}
                  placeholder="Write or paste the snippet content…"
                  className="min-h-[120px] resize-vertical focus-visible:outline-none focus-visible:ring-0"
                  tabIndex={editing ? 0 : -1}
                />
              )}

              <div className="mt-2 flex items-center justify-end gap-2">
                <Button
                  variant="destructive"
                  size="icon"
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete?.(item)
                  }}
                  title="Delete"
                  tabIndex={editing ? 0 : -1}>
                  <IconTrash className="h-4 w-4" />
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-fit pl-2 pr-3 gap-1"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleCancel()
                  }}
                  title="Cancel"
                  tabIndex={editing ? 0 : -1}>
                  <IconX className="h-4 w-4" />
                  Cancel
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  className="w-fit px-4 gap-1"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleSave()
                  }}
                  title="Save (⌘/Ctrl+Enter)"
                  tabIndex={editing ? 0 : -1}>
                  <IconDeviceFloppy className="h-4 w-4 mr-1" />
                  Save
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

function SkeletonList({ rows = 6 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="mb-2">
          <div className="flex items-center justify-between rounded-xl border px-3 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-7 w-7 rounded-md bg-gray-200" />
              <div className="min-w-0 space-y-2">
                <div className="h-4 w-56 bg-gray-200 rounded animate-pulse" />
                <div className="h-3 w-40 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
            <div className="h-5 w-14 bg-gray-200 rounded animate-pulse" />
          </div>
        </li>
      ))}
    </>
  )
}
