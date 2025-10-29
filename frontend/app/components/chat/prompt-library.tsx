import { useMemo } from "react"
import { createPrompt, deletePrompt, listPrompts, updatePrompt } from "@/services/promptServices"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import PromptLibraryDialog, { type LibraryItem, type LibraryMode } from "./prompt-library-dialog"

export default function PromptLibrary({
  mode, // "snippets" | "styles"
  open,
  onOpenChange,
  onInsert, // only used for snippets
}: {
  mode: LibraryMode
  open: boolean
  onOpenChange: (open: boolean) => void
  onInsert?: (item: LibraryItem) => void
}) {
  const queryClient = useQueryClient()
  const isGlobal = mode === "styles"

  const qKey = ["prompts", { is_global: isGlobal, sort: "updated", order: "desc" }]
  const { data, isFetching } = useQuery({
    queryKey: qKey,
    enabled: open,
    queryFn: async () => {
      const rows = await listPrompts({ is_global: isGlobal, sort: "updated", order: "desc" })
      return rows.map<LibraryItem>((p) => ({
        id: p.id,
        title: p.title,
        content: p.content,
        updatedAt: p.updatedAt,
      }))
    },
    staleTime: 60_000, // 1 min cache freshness
    refetchOnWindowFocus: true,
  })

  const items = useMemo(() => data ?? [], [data])

  const createMut = useMutation({
    mutationFn: async () =>
      createPrompt({ title: isGlobal ? "New style" : "New prompt", content: "", is_global: isGlobal }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: qKey })
      const prev = queryClient.getQueryData<LibraryItem[]>(qKey) ?? []
      const optimistic: LibraryItem = {
        id: `tmp-${crypto.randomUUID()}`,
        title: isGlobal ? "New style" : "New prompt",
        content: "",
        updatedAt: new Date().toISOString(),
      }
      queryClient.setQueryData<LibraryItem[]>(qKey, [optimistic, ...prev])
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qKey, ctx.prev)
      toast.error("Failed to create")
    },
    onSuccess: (created) => {
      queryClient.setQueryData<LibraryItem[]>(qKey, (curr = []) => {
        // replace optimistic item if present
        const idx = curr.findIndex((i) => String(i.id).startsWith("tmp-"))
        const next = { id: created.id, title: created.title, content: created.content, updatedAt: created.updatedAt }
        if (idx >= 0) {
          const copy = curr.slice()
          copy[idx] = next
          return copy
        }
        return [next, ...curr]
      })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: qKey }),
  })

  const saveMut = useMutation({
    mutationFn: ({ item, patch }: { item: LibraryItem; patch: { title: string; content?: string } }) =>
      updatePrompt(Number(item.id), patch),
    onMutate: async ({ item, patch }) => {
      await queryClient.cancelQueries({ queryKey: qKey })
      const prev = queryClient.getQueryData<LibraryItem[]>(qKey) ?? []
      queryClient.setQueryData<LibraryItem[]>(
        qKey,
        prev.map((i) => (i.id === item.id ? { ...i, ...patch } : i)),
      )
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qKey, ctx.prev)
      toast.error("Failed to save")
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: qKey }),
  })

  const renameMut = useMutation({
    mutationFn: ({ item, title }: { item: LibraryItem; title: string }) => updatePrompt(Number(item.id), { title }),
    onMutate: async ({ item, title }) => {
      await queryClient.cancelQueries({ queryKey: qKey })
      const prev = queryClient.getQueryData<LibraryItem[]>(qKey) ?? []
      queryClient.setQueryData<LibraryItem[]>(
        qKey,
        prev.map((i) => (i.id === item.id ? { ...i, title } : i)),
      )
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qKey, ctx.prev)
      toast.error("Failed to rename")
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: qKey }),
  })

  const deleteMut = useMutation({
    mutationFn: (item: LibraryItem) => deletePrompt(Number(item.id)),
    onMutate: async (item) => {
      await queryClient.cancelQueries({ queryKey: qKey })
      const prev = queryClient.getQueryData<LibraryItem[]>(qKey) ?? []
      queryClient.setQueryData<LibraryItem[]>(
        qKey,
        prev.filter((i) => i.id !== item.id),
      )
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qKey, ctx.prev)
      toast.error("Failed to delete")
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: qKey }),
  })

  return (
    <PromptLibraryDialog
      mode={mode}
      open={open}
      onOpenChange={onOpenChange}
      loading={isFetching}
      items={items}
      onInsert={isGlobal ? undefined : onInsert}
      onCreate={() => createMut.mutate()}
      onSave={(item, patch) => saveMut.mutate({ item, patch })}
      onRename={(item, newTitle) => {
        if (!newTitle || newTitle === item.title) return
        renameMut.mutate({ item, title: newTitle })
      }}
      onDelete={(item) => deleteMut.mutate(item)}
    />
  )
}
