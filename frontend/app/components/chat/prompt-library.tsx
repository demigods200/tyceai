import { listPrompts } from "@/services/promptServices"
import type { Prompt } from "@/types/prompt"
import { useQuery } from "@tanstack/react-query"

import PromptLibraryDialog from "./prompt-library-dialog"

export default function PromptLibrary({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onInsert?: (item: Prompt) => void
}) {
  const qKey = ["prompts", { sort: "updated", order: "desc" }]
  const { data, isLoading } = useQuery({
    queryKey: qKey,
    enabled: open,
    queryFn: () => listPrompts({ sort: "updated", order: "desc" }),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  })

  return (
    <PromptLibraryDialog
      open={open}
      onOpenChange={onOpenChange}
      loading={isLoading}
      items={data ?? []}
      onInsert={onInsert}
    />
  )
}
