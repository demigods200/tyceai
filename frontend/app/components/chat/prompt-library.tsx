import { useMemo } from "react"
import { createPrompt, deletePrompt, listPrompts, updatePrompt } from "@/services/promptServices"
import type { Prompt } from "@/types/prompt"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import PromptLibraryDialog from "./prompt-library-dialog"

function promptCompare(a: Prompt, b: Prompt): number {
  if (a.isContext !== b.isContext) return a.isContext ? -1 : 1
  return b.updatedAt < a.updatedAt ? -1 : 1
}

export default function PromptLibrary({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onInsert?: (item: Prompt) => void
}) {
  const queryClient = useQueryClient()

  const qKey = ["prompts", { sort: "updated", order: "desc" }]
  const { data, isLoading } = useQuery({
    queryKey: qKey,
    enabled: open,
    queryFn: async () => {
      const rows = await listPrompts({ sort: "updated", order: "desc" })
      return rows
    },
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  })

  const items = useMemo(() => data ?? [], [data])

  const createMut = useMutation({
    mutationFn: async (data: { title: string; content: string; isContext: boolean }) =>
      createPrompt({ title: data.title, content: data.content, is_context: data.isContext }),
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: qKey })
      const prev = (queryClient.getQueryData<Prompt[]>(qKey) ?? []) as Prompt[]
      const now = new Date().toISOString()
      const optimistic: Prompt = {
        id: `tmp-${crypto.randomUUID()}`,
        title: data.title,
        content: data.content,
        isContext: data.isContext,
        userId: "",
        createdAt: now,
        updatedAt: now,
      }
      queryClient.setQueryData<Prompt[]>(qKey, [optimistic, ...prev].sort(promptCompare))
      return { prev, tmpId: optimistic.id }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qKey, ctx.prev)
      toast.error("Failed to create")
    },
    onSuccess: (created, _vars, ctx) => {
      queryClient.setQueryData<Prompt[]>(qKey, (curr = []) => {
        return curr.map((i) => (i.id === ctx?.tmpId ? created : i))
      })
    },
  })

  const saveMut = useMutation({
    mutationFn: ({ item, patch }: { item: Prompt; patch: { title?: string; content?: string; isContext?: boolean } }) =>
      updatePrompt(item.id, { title: patch.title, content: patch.content, is_context: patch.isContext }),
    onMutate: async ({ item, patch }) => {
      await queryClient.cancelQueries({ queryKey: qKey })
      const prev = (queryClient.getQueryData<Prompt[]>(qKey) ?? []) as Prompt[]

      const optimisticPatch: Partial<Prompt> = {
        updatedAt: new Date().toISOString(),
        title: patch.title,
        content: patch.content,
        isContext: patch.isContext,
      }

      const patched = prev.map((i) => (i.id === item.id ? { ...i, ...optimisticPatch } : i)).sort(promptCompare)
      queryClient.setQueryData<Prompt[]>(qKey, patched)
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qKey, ctx.prev)
      toast.error("Failed to save")
    },
    onSuccess: (updated, { item }) => {
      if (!updated) return
      queryClient.setQueryData<Prompt[]>(qKey, (curr = []) => curr.map((i) => (i.id === item.id ? updated : i)))
    },
  })

  const renameMut = useMutation({
    mutationFn: ({ item, title }: { item: Prompt; title: string }) => updatePrompt(item.id, { title }),
    onMutate: async ({ item, title }) => {
      await queryClient.cancelQueries({ queryKey: qKey })
      const prev = (queryClient.getQueryData<Prompt[]>(qKey) ?? []) as Prompt[]
      const patched = prev.map((i) => (i.id === item.id ? { ...i, title, updatedAt: new Date().toISOString() } : i))
      queryClient.setQueryData<Prompt[]>(qKey, patched.sort(promptCompare))
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qKey, ctx.prev)
      toast.error("Failed to rename")
    },
  })

  const deleteMut = useMutation({
    mutationFn: (item: Prompt) => deletePrompt(item.id),
    onMutate: async (item) => {
      await queryClient.cancelQueries({ queryKey: qKey })
      const prev = (queryClient.getQueryData<Prompt[]>(qKey) ?? []) as Prompt[]
      queryClient.setQueryData<Prompt[]>(
        qKey,
        prev.filter((i) => i.id !== item.id),
      )
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qKey, ctx.prev)
      toast.error("Failed to delete")
    },
  })

  const isItemLoading = (itemId: string) => {
    if (saveMut.isPending && saveMut.variables?.item.id === itemId) return true
    if (renameMut.isPending && renameMut.variables?.item.id === itemId) return true
    if (deleteMut.isPending && deleteMut.variables?.id === itemId) return true
    return false
  }

  return (
    <PromptLibraryDialog
      open={open}
      onOpenChange={onOpenChange}
      loading={isLoading}
      items={items}
      onInsert={onInsert}
      onCreate={(data) => createMut.mutate(data)}
      onSave={(item, patch) => saveMut.mutate({ item, patch })}
      onRename={(item, newTitle) => {
        if (!newTitle || newTitle === item.title) return
        renameMut.mutate({ item, title: newTitle })
      }}
      onDelete={(item) => deleteMut.mutate(item)}
      isItemLoading={isItemLoading}
    />
  )
}
