import { useMemo, useState } from "react"
import { Plus, Search } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

export type LibraryMode = "snippets" | "styles"

export type LibraryItem = {
  id: string | number
  title: string
  content?: string
  updatedAt: string // ISO
  enabled?: boolean // used for 'styles'
}

export default function PromptLibraryDialog({
  mode,
  open,
  onOpenChange,
  items,
  onInsert,
  onToggleStyle,
  onCreate,
  onRename,
  onDelete,
}: {
  mode: LibraryMode
  open: boolean
  onOpenChange: (open: boolean) => void
  items: LibraryItem[]
  onInsert?: (item: LibraryItem) => void
  onToggleStyle?: (item: LibraryItem, enabled: boolean) => void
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="text-2xl">{title}</DialogTitle>
          <DialogDescription>{subtitle}</DialogDescription>
        </DialogHeader>

        <div className="px-6 pb-6 space-y-4">
          <div className="flex items-center justify-between">
            <Button variant="outline" onClick={onCreate} className="rounded-full">
              <Plus className="h-4 w-4 mr-2" />
              {mode === "snippets" ? "Prompt" : "Style"}
            </Button>

            <div className="relative w-64">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={mode === "snippets" ? "Search prompts" : "Search styles"}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-[minmax(0,1fr)_auto] px-2 text-sm font-medium text-muted-foreground">
            <div>Name</div>
            <div className="text-right pr-2">Last Updated</div>
          </div>

          <ScrollArea className="max-h-[420px]">
            <ul className="px-2 pb-2">
              {filtered.map((item) => (
                <PromptRow
                  key={item.id}
                  mode={mode}
                  item={item}
                  onInsert={onInsert}
                  onToggleStyle={onToggleStyle}
                  onRename={onRename}
                  onDelete={onDelete}
                />
              ))}
              {filtered.length === 0 && (
                <div className="text-sm text-muted-foreground py-12 text-center">
                  No {mode === "snippets" ? "prompts" : "styles"} found
                </div>
              )}
            </ul>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function PromptRow({
  mode,
  item,
  onInsert,
  onToggleStyle,
  onRename,
  onDelete,
}: {
  mode: LibraryMode
  item: LibraryItem
  onInsert?: (item: LibraryItem) => void
  onToggleStyle?: (item: LibraryItem, enabled: boolean) => void
  onRename?: (item: LibraryItem, newTitle: string) => void
  onDelete?: (item: LibraryItem) => void
}) {
  const date = new Date(item.updatedAt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
  })

  return (
    <li className="mb-2">
      <div className="flex items-center justify-between rounded-xl border px-3 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <PromptGlyph />
          <div className="min-w-0">
            <div className="truncate">{item.title}</div>
            {mode === "snippets" && item.content ? (
              <div className="text-xs text-muted-foreground truncate max-w-[36ch]">{item.content}</div>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Badge variant="secondary" className="text-xs">
            {date}
          </Badge>

          {mode === "snippets" ? (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => onRename?.(item, item.title)}>
                Rename
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onDelete?.(item)}>
                Delete
              </Button>
              <Button size="sm" onClick={() => onInsert?.(item)} className="ml-1">
                Insert
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => onRename?.(item, item.title)}>
                Rename
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onDelete?.(item)}>
                Delete
              </Button>
              <StyleToggle enabled={!!item.enabled} onChange={(v) => onToggleStyle?.(item, v)} />
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

function PromptGlyph() {
  return <div className="h-7 w-7 rounded-md border flex items-center justify-center text-xs font-semibold">P</div>
}

function StyleToggle({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      className={cn(
        "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
        enabled ? "bg-primary" : "bg-muted",
      )}
      aria-pressed={enabled}>
      <span
        className={cn(
          "inline-block h-5 w-5 transform rounded-full bg-background shadow transition-transform",
          enabled ? "translate-x-5" : "translate-x-1",
        )}
      />
    </button>
  )
}
