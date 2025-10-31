import { useEffect, useMemo, useRef, useState } from "react"
import type { Prompt } from "@/types/prompt"
import {
  IconDeviceFloppy,
  IconDotsVertical,
  IconEdit,
  IconInfoCircle,
  IconPlus,
  IconSearch,
  IconTrash,
  IconX,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export default function PromptLibraryDialog({
  open,
  onOpenChange,
  items,
  loading = false,
  onInsert,
  onSave,
  onCreate,
  onRename,
  onDelete,
  isItemLoading,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: Prompt[]
  loading?: boolean
  onInsert?: (item: Prompt) => void
  onSave?: (item: Prompt, { title, content }: { title: string; content?: string }) => void
  onCreate?: () => void
  onRename?: (item: Prompt, newTitle: string) => void
  onDelete?: (item: Prompt) => void
  isItemLoading?: (itemId: string) => boolean
}) {
  const [q, setQ] = useState("")

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase()
    if (!query) return items
    return items.filter(
      (i) => i.title.toLowerCase().includes(query) || (i.content?.toLowerCase().includes(query) ?? false),
    )
  }, [items, q])
  const showSkeletons = loading && items.length === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <TooltipProvider>
        <DialogContent
          className="max-w-xl p-0 sm:max-h-[85vh] [container-type:inline-size]"
          aria-busy={loading}
          aria-describedby={undefined}>
          <DialogHeader className="px-4">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-2xl">Prompts</DialogTitle>
              </div>
            </div>
          </DialogHeader>

          <div className="px-6 pb-6 space-y-4 overflow-hidden">
            <div className="text-sm text-neutral-500">Manage and select your frequently used prompts.</div>
            <div className="flex flex-row justify-between gap-2">
              <div className="relative w-full mr-4">
                <IconSearch
                  color="gray"
                  className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                />
                <Input
                  placeholder="Search prompts"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="pl-8 rounded-full focus:ring-0! focus:ring-offset-0!"
                />
              </div>
              <Button
                variant="primary"
                size="sm"
                className="w-fit pl-2 pr-4 gap-0 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset]"
                onClick={onCreate}
                disabled={loading}>
                <IconPlus className="h-4 w-4 mr-2" />
                New
              </Button>
            </div>

            <ScrollArea className="h-[60vh] md:h-[420px] min-h-32">
              <ul className="pb-2 w-[calc(100cqw_-_3rem)] max-w-none min-w-0">
                {showSkeletons ? (
                  <SkeletonList rows={6} />
                ) : filtered.length > 0 ? (
                  filtered.map((item) => (
                    <PromptRow
                      key={item.id}
                      item={item}
                      loading={isItemLoading ? isItemLoading(item.id) : false}
                      onSave={onSave}
                      onInsert={onInsert}
                      onRename={onRename}
                      onDelete={onDelete}
                    />
                  ))
                ) : (
                  <div className="text-sm text-muted-foreground py-12 text-center">No prompts found</div>
                )}
              </ul>
            </ScrollArea>
          </div>
        </DialogContent>
      </TooltipProvider>
    </Dialog>
  )
}
export function PromptRow({
  item,
  loading,
  onInsert,
  onRename,
  onDelete,
  onSave,
}: {
  item: Prompt
  loading?: boolean
  onInsert?: (item: Prompt) => void
  onRename?: (item: Prompt, newTitle: string) => void
  onDelete?: (item: Prompt) => void
  onSave?: (item: Prompt, patch: { title: string; content?: string; isContext?: boolean }) => void
}) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(item.title)
  const [content, setContent] = useState(item.content ?? "")
  const [isContext, setisContext] = useState(item.isContext ?? false)
  const titleRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (editing) titleRef.current?.focus()
  }, [editing])

  useEffect(() => {
    if (!editing) {
      setTitle(item.title)
      setContent(item.content ?? "")
      setisContext(item.isContext ?? false)
    }
  }, [item.id, item.title, item.content, item.isContext])

  const handleDoubleClick = () => {
    if (loading || editing) return
    onInsert?.(item)
  }

  const handleEdit = () => {
    if (loading) return
    setEditing(true)
  }

  const handleCancel = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    setTitle(item.title)
    setContent(item.content ?? "")
    setisContext(item.isContext ?? false)
    setEditing(false)
  }

  const handleSave = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    const trimmed = title.trim() || "Untitled"
    if (onSave) {
      onSave(item, { title: trimmed, content, isContext })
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
        onDoubleClick={handleDoubleClick}
        className={cn(
          "rounded-xl border px-3 py-3 cursor-pointer",
          "hover:bg-accent/40",
          "transition-[box-shadow,background-color] duration-200 ease-out",
          editing && "bg-accent/30 shadow-[0_0_0_2px_hsl(var(--primary)/0.25)]",
          loading && "opacity-70 pointer-events-none",
        )}
        role="button"
        tabIndex={0}
        aria-expanded={editing}>
        <div className="flex items-center gap-3">
          <div className="flex flex-1 items-center gap-3 min-w-0 basis-0">
            <div className="h-7 w-7 mx-2 rounded-md flex flex-col items-center justify-center">
              <div className="text-md font-semibold h-4 mb-1">P</div>
              {item.isContext && <div className="text-xs font-light text-neutral-500">Context</div>}
            </div>

            <div className="min-w-0 flex-1">
              {!editing ? (
                <div>
                  <div className="truncate font-medium">{title}</div>
                  <div className="truncate text-xs font-light text-subtitle">{content}</div>
                </div>
              ) : (
                <div className="flex flex-row gap-2">
                  <Input
                    ref={titleRef}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onClick={(e) => e.stopPropagation()}
                    placeholder="Title"
                    className="h-8 bg-[#F6F6F8] font-medium border-none focus:ring-0! focus:ring-offset-0!"
                  />
                  <Tooltip delayDuration={0}>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-2 cursor-auto">
                        <IconInfoCircle className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">Context</span>
                        <Checkbox
                          className="cursor-pointer data-[state=checked]:bg-primary"
                          checked={isContext}
                          onCheckedChange={(checked) => setisContext(checked === true)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Applies the prompt as context across all chats</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                {!editing && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={loading}
                    onClick={(e) => e.stopPropagation()}>
                    <IconDotsVertical className="h-4 w-4" />
                  </Button>
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation()
                    handleEdit()
                  }}>
                  <IconEdit />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete?.(item)
                  }}
                  className="text-destructive focus:text-destructive hover:text-red-600 text-red-600">
                  <IconTrash />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
            )}>
            <div className="mt-3 pl-14">
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onKeyDown={handleKeyDown}
                onClick={(e) => e.stopPropagation()}
                placeholder="Write or paste the snippet content…"
                className="min-h-64 bg-[#F6F6F8] border-none resize-vertical focus-visible:outline-none focus-visible:ring-0"
                tabIndex={editing ? 0 : -1}
              />

              <div className="mt-2 flex items-center justify-end gap-2">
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
