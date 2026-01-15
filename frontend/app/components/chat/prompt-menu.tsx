import { useState } from "react"
import { type Prompt } from "@/types/prompt"

import { Button } from "@/components/ui/button"
import PromptLibrary from "./prompt-library"

export default function PromptMenuToggle({
  className,
  onInsert,
}: {
  className?: string
  onInsert?: (item: Prompt) => void
}) {
  const [open, setOpen] = useState<boolean>(false)

  return (
    <div className={className}>
      <div className="flex items-end justify-end gap-2">
        <Button
          data-testid="prompts-button"
          variant={open ? "secondary" : "ghost"}
          size="sm"
          className="gap-1 max-h-max py-1.5 px-2 rounded-lg"
          onClick={() => setOpen(!open)}>
          Prompts
        </Button>
      </div>

      {open && (
        <PromptLibrary
          open={open}
          onOpenChange={(open: boolean) => setOpen(open)}
          onInsert={(item: Prompt) => {
            onInsert?.(item)
            setOpen(false)
          }}
        />
      )}
    </div>
  )
}
