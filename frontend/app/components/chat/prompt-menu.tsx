import { useState } from "react"

import { Button } from "@/components/ui/button"
import PromptLibrary from "./prompt-library"
import { type LibraryItem, type LibraryMode } from "./prompt-library-dialog"

export default function PromptMenuToggle({
  className,
  onInsert,
}: {
  className?: string
  onInsert?: (item: LibraryItem) => void
}) {
  const [openMode, setOpenMode] = useState<LibraryMode | null>(null)

  const open = openMode !== null

  return (
    <div className={className}>
      <div className="flex items-end justify-end gap-2">
        <Button
          variant={openMode === "snippets" ? "secondary" : "outline"}
          size="sm"
          className="gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset]"
          onClick={() => setOpenMode("snippets")}>
          Prompts
        </Button>
        {/* Styles button disabled for now  *}
        {* <Button
          variant={openMode === "styles" ? "secondary" : "outline"}
          size="sm"
          className="rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset]"
          onClick={() => setOpenMode("styles")}>
          Styles
        </Button> */}
      </div>

      {open && (
        <PromptLibrary
          mode="snippets" // or "styles"
          open={open}
          onOpenChange={(open) => setOpenMode(open ? "snippets" : null)}
          onInsert={(item: LibraryItem) => {
            onInsert?.(item)
            setOpenMode(null)
          }}
        />
      )}
    </div>
  )
}
