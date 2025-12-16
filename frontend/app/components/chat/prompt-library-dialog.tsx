import { useEffect, useMemo, useRef, useState } from "react"
import type { Prompt } from "@/types/prompt"
import { IconDotsVertical, IconEdit, IconInfoCircle, IconPlus, IconSearch, IconTrash } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import CreatePrompt from "../prompt/create-prompt"
import StylePrompt from "../prompt/style"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"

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
  onCreate?: (data: { title: string; content: string; isContext: boolean }) => void
  onRename?: (item: Prompt, newTitle: string) => void
  onDelete?: (item: Prompt) => void
  isItemLoading?: (itemId: string) => boolean
}) {
  const [q, setQ] = useState("")
  const [draftPrompt, setDraftPrompt] = useState<Prompt | null>(null)
  const [selectedPrompt, setSelectedPrompt] = useState<any>()

  const allItems = useMemo(() => {
    if (draftPrompt) {
      return [draftPrompt, ...items]
    }
    return items
  }, [draftPrompt, items])

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase()
    if (!query) return allItems
    return allItems.filter(
      (i) => i.title.toLowerCase().includes(query) || (i.content?.toLowerCase().includes(query) ?? false),
    )
  }, [allItems, q])
  const showSkeletons = loading && items.length === 0

  const handleCreateNew = () => {
    const now = new Date().toISOString()
    const draft: Prompt = {
      id: `draft-${crypto.randomUUID()}`,
      title: "",
      content: "",
      isContext: false,
      userId: "",
      createdAt: now,
      updatedAt: now,
    }
    setDraftPrompt(draft)
  }

  const handleSaveDraft = (data: { title: string; content: string; isContext: boolean }) => {
    onCreate?.(data)
    setDraftPrompt(null)
  }

  const handleCancelDraft = () => {
    setDraftPrompt(null)
  }

  function createStyleGuide() {
    setSelectedPrompt({ type: "style" })
  }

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

          {selectedPrompt && (
            <div className="p-2 pt-0 flex flex-col gap-2 h-[60vh] md:h-[420px] min-h-32">
              {selectedPrompt.id && (
                <StylePrompt
                  title="Optimized Range Merging Utility"
                  prompt="You are tasked with designing a production-grade function that merges overlapping and adjacent numeric ranges.

Requirements:
- Accept an array of ranges in the form `{ from: number, to: number }`
- Handle unsorted input
- Merge overlapping and directly adjacent ranges
- Operate in optimal time complexity
- Avoid unnecessary memory allocations
- Be safe for large datasets

Deliverables:
- The function implementation
- A short explanation of the approach
- Time and space complexity analysis
- At least one example showing correct input → output behavior

Edge Cases to Consider:
- Fully overlapping ranges
- Nested ranges
- Single-element input
- Already merged input
- Empty input"
                  fileRef=""
                />
              )}
              {!selectedPrompt.id && (
                <CreatePrompt type={selectedPrompt.type} onClose={() => setSelectedPrompt(undefined)} />
              )}
            </div>
          )}

          {!selectedPrompt && (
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
                    className="pl-8 rounded-full focus:ring-0! focus:ring-offset-0! h-[37px]"
                  />
                </div>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      data-testid="new-file-button"
                      variant="primary"
                      size="sm"
                      className="w-fit pl-2 px-3 gap-2 rounded-lg">
                      <IconPlus />
                      New
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="flex flex-col p-1 w-max rounded-xl" align="end">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 justify-start w-32"
                      // disabled={isPending}
                      onClick={handleCreateNew}>
                      New Prompt
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 justify-start w-32"
                      // disabled={isPending}
                      onClick={createStyleGuide}>
                      New Style Guide
                    </Button>
                  </PopoverContent>
                </Popover>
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
                        isDraft={item.id.startsWith("draft-")}
                        onSaveDraft={handleSaveDraft}
                        onCancelDraft={handleCancelDraft}
                      />
                    ))
                  ) : (
                    <div className="text-sm text-muted-foreground py-12 text-center">No prompts found</div>
                  )}
                </ul>
              </ScrollArea>
            </div>
          )}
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
  isDraft = false,
  onSaveDraft,
  onCancelDraft,
}: {
  item: Prompt
  loading?: boolean
  onInsert?: (item: Prompt) => void
  onRename?: (item: Prompt, newTitle: string) => void
  onDelete?: (item: Prompt) => void
  onSave?: (item: Prompt, patch: { title: string; content?: string; isContext?: boolean }) => void
  isDraft?: boolean
  onSaveDraft?: (data: { title: string; content: string; isContext: boolean }) => void
  onCancelDraft?: () => void
}) {
  const [editing, setEditing] = useState(isDraft)
  const [title, setTitle] = useState(item.title)
  const [content, setContent] = useState(item.content ?? "")
  const [isContext, setisContext] = useState(item.isContext ?? false)
  const titleRef = useRef<HTMLInputElement | null>(null)

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const animateOpen = editing && mounted

  useEffect(() => {
    if (editing) titleRef.current?.focus()
  }, [editing])

  useEffect(() => {
    if (!editing) {
      setTitle(item.title)
      setContent(item.content ?? "")
      setisContext(item.isContext ?? false)
    }
  }, [item.id, item.title, item.content, item.isContext, editing])

  useEffect(() => {
    if (isDraft) setEditing(true)
  }, [isDraft])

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
    if (isDraft) {
      onCancelDraft?.()
    } else {
      setTitle(item.title)
      setContent(item.content ?? "")
      setisContext(item.isContext ?? false)
      setEditing(false)
    }
  }

  const handleSave = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    const trimmed = title.trim() || "Untitled"
    if (isDraft) {
      onSaveDraft?.({ title: trimmed, content, isContext })
    } else if (onSave) {
      onSave(item, { title: trimmed, content, isContext })
      setEditing(false)
    }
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
          "rounded-xl border px-3 py-3",
          "motion-safe:transition-[box-shadow,background-color] motion-safe:duration-200 ease-out",
          editing && "shadow-[0_0_0_2px_hsl(var(--primary)/0.25)]",
          loading && "opacity-70 pointer-events-none",
          !(editing || loading) && "cursor-pointer hover:bg-gray-50 hover:shadow-xs transition-colors",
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
                      <p>Applies the prompt to every message</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isDraft && (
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
            )}
          </div>
        </div>

        <div
          className={cn(
            "grid overflow-hidden motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-300 motion-safe:ease-in-out",
            animateOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
          aria-hidden={!editing}>
          <div className="min-h-0">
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
                  className="w-fit px-4 gap-1"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleCancel()
                  }}
                  title="Cancel"
                  tabIndex={editing ? 0 : -1}>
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
