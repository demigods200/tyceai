import { useMemo, useState } from "react"
import { deletePrompt } from "@/services/promptServices"
import type { Prompt as PromptType } from "@/types/prompt"
import { IconDotsVertical, IconEdit, IconPlus, IconSearch, IconTrash } from "@tabler/icons-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import Prompt from "@/components/prompt/prompt"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"

export default function PromptLibraryDialog({
  open,
  onOpenChange,
  items,
  loading = false,
  onInsert,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: PromptType[]
  loading?: boolean
  onInsert?: (item: PromptType) => void
}) {
  const [q, setQ] = useState("")
  const [selectedPrompt, setSelectedPrompt] = useState<Partial<PromptType> & Pick<PromptType, "type">>()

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
                <DialogTitle className="text-2xl">
                  {!selectedPrompt
                    ? "Prompts"
                    : `${selectedPrompt.id ? "Edit" : "New"} ${selectedPrompt.type === "style" ? "Style " : ""}Prompt`}
                </DialogTitle>
              </div>
            </div>
          </DialogHeader>

          {selectedPrompt && (
            <div className="px-6 pb-4 pt-0 flex flex-col gap-2 h-[60vh] md:max-h-[533px] min-h-32">
              <Prompt prompt={selectedPrompt} onClose={() => setSelectedPrompt(undefined)} />
            </div>
          )}

          {!selectedPrompt && (
            <div className="px-6 pb-6 space-y-4 overflow-hidden">
              <div className="text-sm text-neutral-500">Manage and select your frequently used prompts.</div>
              <div className="flex flex-row justify-between gap-2">
                <div className="relative w-full">
                  <IconSearch
                    color="gray"
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                  />
                  <Input
                    placeholder="Search prompts"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    className="pl-10 rounded-full focus:ring-0! focus:ring-offset-0! h-[37px]"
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
                      className="h-8 px-2 justify-start w-34"
                      onClick={() => setSelectedPrompt({ type: "action" })}>
                      New Prompt
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 justify-start w-34"
                      onClick={() => setSelectedPrompt({ type: "style" })}>
                      New Style Prompt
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
                        data-testid={`prompt-row`}
                        key={item.id}
                        item={item}
                        onEdit={() => setSelectedPrompt(item)}
                        onInsert={() => onInsert?.(item)}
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

export function PromptRow({ item, onInsert, onEdit }: { item: PromptType; onInsert?: () => void; onEdit: () => void }) {
  const queryClient = useQueryClient()
  const { mutate, isPending } = useMutation({
    mutationFn: deletePrompt,
    onSuccess(_, variables) {
      queryClient.setQueryData(["prompts", { sort: "updated", order: "desc" }], (old: PromptType[] = []) =>
        old.filter((d) => d.id !== variables),
      )
    },
  })

  return (
    <li className="mb-2">
      <div
        onDoubleClick={() => {
          if (isPending) return
          onInsert?.()
        }}
        className={cn(
          "rounded-xl border px-3 py-3",
          "motion-safe:transition-[box-shadow,background-color] motion-safe:duration-200 ease-out",
          isPending && "opacity-70 pointer-events-none",
          !isPending && "cursor-pointer hover:bg-gray-50 hover:shadow-xs transition-colors",
        )}
        role="button"
        tabIndex={0}>
        <div className="flex items-center gap-3">
          <div className="flex flex-1 items-center gap-3 min-w-0 basis-0">
            <div className="h-7 w-7 mx-2 rounded-md flex flex-col items-center justify-center">
              <div className="text-md font-semibold h-4 mb-1">{item.type === "style" ? "S" : "P"}</div>
              {item.is_context && <div className="text-xs font-light text-neutral-500">Context</div>}
            </div>

            <div className="min-w-0 flex-1">
              <div>
                <div className="truncate font-medium" data-testid="prompt-row-title">
                  {item.title}
                </div>
                <div className="truncate text-xs font-light text-subtitle" data-testid="prompt-row-compose-message">
                  {item.content}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  data-testid="prompt-row-dropdown-menu"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  disabled={isPending}
                  onClick={(e) => e.stopPropagation()}>
                  <IconDotsVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation()
                    onEdit()
                  }}>
                  <IconEdit />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation()
                    mutate(item.id)
                  }}
                  className="text-destructive focus:text-destructive hover:text-red-600 text-red-600">
                  <IconTrash />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
