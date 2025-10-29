import { useState } from "react"
import { Quote, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import PromptLibraryDialog, { type LibraryItem, type LibraryMode } from "./prompt-library-dialog"

export default function PromptMenuToggle({
  snippets = [],
  styles = [],
  className,
  onInsertSnippet,
  onToggleStyle,
  onCreateSnippet,
  onCreateStyle,
  onRenameItem,
  onDeleteItem,
}: {
  snippets?: LibraryItem[]
  styles?: LibraryItem[]
  className?: string
  onInsertSnippet?: (item: LibraryItem) => void
  onToggleStyle?: (item: LibraryItem, enabled: boolean) => void
  onCreateSnippet?: () => void
  onCreateStyle?: () => void
  onRenameItem?: (item: LibraryItem, newTitle: string) => void
  onDeleteItem?: (item: LibraryItem) => void
}) {
  const [openMode, setOpenMode] = useState<LibraryMode | null>(null)

  const open = openMode !== null

  return (
    <div className={className}>
      <div className="flex items-end justify-end gap-2">
        <Button
          variant={openMode === "snippets" ? "secondary" : "outline"}
          size="sm"
          // Make borders lighter on the top and darker on the bottom
          className="rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset]"
          onClick={() => setOpenMode("snippets")}>
          Prompts
        </Button>
        {/* <Button
          variant={openMode === "styles" ? "secondary" : "outline"}
          size="sm"
          className="rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset]"
          onClick={() => setOpenMode("styles")}>
          Styles
        </Button> */}
      </div>

      {open && (
        <PromptLibraryDialog
          mode={openMode!}
          open={open}
          onOpenChange={(v) => !v && setOpenMode(null)}
          items={openMode === "snippets" ? snippets : styles}
          onInsert={onInsertSnippet}
          onToggleStyle={onToggleStyle}
          onCreate={openMode === "snippets" ? onCreateSnippet : onCreateStyle}
          onRename={onRenameItem}
          onDelete={onDeleteItem}
        />
      )}
    </div>
  )
}
