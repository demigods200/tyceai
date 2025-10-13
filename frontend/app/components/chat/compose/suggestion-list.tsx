import { useEffect, useRef } from "react"
import { useTabStore } from "@/stores/workspace-store"
import type { FileListResponse } from "@/types/s3"

import { debouncePromise } from "@/lib/functions"
import apiClient from "@/lib/ky"

type MentionItem = { id: string; label: string; subtitle?: string; path?: string; isFolder?: boolean }

let inflight: AbortController | null = null
async function fetchMentionItems(query: string): Promise<MentionItem[]> {
  if (inflight) inflight.abort()
  inflight = new AbortController()

  const tabs = useTabStore.getState().tabs
  const queryLower = query.toLowerCase()

  const tabItems: MentionItem[] = tabs
    .filter((tab) => tab.metadata)
    .map((tab) => ({
      id: tab.metadata!.id,
      label: tab.metadata!.virtualPath.split("/").pop() || tab.metadata!.id,
      subtitle: tab.metadata!.virtualPath,
      path: tab.metadata!.virtualPath,
      isFolder: false,
    }))
    .filter(
      (item) =>
        !query || item.label.toLowerCase().includes(queryLower) || item.path?.toLowerCase().includes(queryLower),
    )

  const searchParams = {
    query: query,
    depth: "0",
    limit: 20,
    sort_by: "last_opened_at",
    include_folders: false,
  }

  const res = await apiClient
    .get("kb-document/list", { searchParams, signal: inflight.signal })
    .json<FileListResponse>()

  const apiItems = res.documents.map((d) => ({
    id: d.id,
    label: d.name,
    subtitle: d.path,
    path: d.path,
    isFolder: d.isFolder,
  }))

  const tabIds = new Set(tabItems.map((t) => t.id))
  const filteredApiItems = apiItems.filter((item) => !tabIds.has(item.id))

  return [...tabItems, ...filteredApiItems]
}

const debouncedFetchMentionItems = debouncePromise(fetchMentionItems, 100)

function SuggestionList({
  items,
  command,
  selectedIndex,
  setSelectedIndex,
}: {
  items: MentionItem[]
  command: (item: MentionItem) => void
  selectedIndex: number
  setSelectedIndex: (i: number) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current?.querySelector<HTMLButtonElement>(`[data-idx="${selectedIndex}"]`)
    el?.scrollIntoView({ block: "nearest" })
  }, [selectedIndex, items])

  if (items.length === 0) {
    return <div className="min-w-56 max-w-96 px-3 py-2 text-sm text-gray-500">No documents found</div>
  }

  return (
    <div ref={containerRef} className="min-w-56 max-w-96 max-h-64 overflow-auto">
      {items.map((item, i) => (
        <button
          key={item.id}
          data-idx={i}
          className={[
            "w-full px-3 py-1.5 text-left flex items-center gap-2",
            "text-sm leading-5",
            "hover:bg-gray-50 focus:bg-gray-50",
            i === selectedIndex ? "bg-gray-100" : "",
            "focus:outline-none focus:ring-1 focus:ring-gray-200",
          ].join(" ")}
          onMouseEnter={() => setSelectedIndex(i)}
          onMouseDown={(e) => {
            e.preventDefault()
            command(item)
          }}>
          <div className="flex-1 truncate">
            <div className="truncate font-medium text-gray-900">{item.label || item.path}</div>
            {item.path && <div className="text-xs text-gray-500 truncate">{item.path}</div>}
          </div>
        </button>
      ))}
    </div>
  )
}

export { debouncedFetchMentionItems, type MentionItem, SuggestionList }
