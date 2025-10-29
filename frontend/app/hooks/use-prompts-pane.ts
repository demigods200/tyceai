import { useEffect, useMemo, useState } from "react"
import { createPrompt } from "@/services/promptServices"
import type { Prompt } from "@/types/prompt"

type SortBy = "updated" | "alpha"

export function usePromptsPane({
  items,
  onChange,
  maxChars = 1500,
}: {
  items: Prompt[]
  onChange: (next: Prompt[]) => void
  maxChars?: number
}) {
  // Sidebar/search/sort/selection
  const [query, setQuery] = useState("")
  const [sortBy, setSortBy] = useState<SortBy>("updated")
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = q
      ? items.filter((p) => p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q))
      : items.slice()
    base.sort((a, b) =>
      sortBy === "alpha"
        ? a.title.localeCompare(b.title)
        : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )
    return base
  }, [items, query, sortBy])

  useEffect(() => {
    if (!selectedId) setSelectedId(filtered[0]?.id ?? null)
    else if (!filtered.some((p) => p.id === selectedId)) setSelectedId(filtered[0]?.id ?? null)
  }, [filtered, selectedId])

  const selected = useMemo(() => filtered.find((p) => p.id === selectedId) ?? null, [filtered, selectedId])

  // Editor state (mirrors selected)
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [dirty, setDirty] = useState(false)
  const contentCount = content.length
  const nearLimit = contentCount > maxChars * 0.9

  useEffect(() => {
    if (selected) {
      setTitle(selected.title)
      setContent(selected.content)
      setDirty(false)
    } else {
      setTitle("")
      setContent("")
      setDirty(false)
    }
  }, [selected?.id])

  // Keyboard shortcuts (scoped to pane lifecycle)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault()
        save()
      }
      if (mod && e.key.toLowerCase() === "n") {
        e.preventDefault()
        add()
      }
      if (e.key === "Escape" && dirty && selected) {
        e.preventDefault()
        e.stopPropagation()
        revertEditor()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, selected, title, content, items])

  // CRUD
  const add = () => {
    // const newP = await createPrompt({ title: "Untitled prompt", content: "", is_global: false })
    // onChange([newP, ...items])
    // setSelectedId(newP.id)
    // setTitle(newP.title)
    // setContent(newP.content)
    // setDirty(false)
  }

  const remove = (id?: string) => {
    const target = id ?? selectedId
    if (!target) return
    onChange(items.filter((p) => p.id !== target))
    if (target === selectedId) setSelectedId(null)
  }

  const save = () => {
    if (!selected) return
    const next = items.map((p) =>
      p.id === selected.id
        ? { ...p, title: title.trim() || "Untitled prompt", content, updatedAt: new Date().toISOString() }
        : p,
    )
    onChange(next)
    setDirty(false)
  }

  const revertEditor = () => {
    if (!selected) return
    setTitle(selected.title)
    setContent(selected.content)
    setDirty(false)
  }

  // Mark dirty when editing
  const _setTitle = (v: string) => {
    setTitle(v)
    setDirty(true)
  }
  const _setContent = (v: string) => {
    setContent(v)
    setDirty(true)
  }

  return {
    // list controls
    query,
    setQuery,
    sortBy,
    setSortBy,
    filtered,
    selected,
    setSelectedId,

    // editor controls
    title,
    setTitle: _setTitle,
    content,
    setContent: _setContent,
    dirty,
    revertEditor,
    nearLimit,
    contentCount,

    // actions
    add,
    remove,
    save,
  }
}
