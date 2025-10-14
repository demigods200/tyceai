import { useTabStore } from "@/stores/workspace-store"
import type { FileListResponse } from "@/types/s3"

import { debouncePromise } from "@/lib/functions"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"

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

  return [...tabItems, ...filteredApiItems].map((item) => ({
    ...item,
    subtitle: item.subtitle?.split("/").slice(0, -1).join("/") + "/",
  }))
}

const debouncedFetchMentionItems = debouncePromise(fetchMentionItems, 100)

function SuggestionList({
  items,
  command,
  selectedIndex,
  setSelectedIndex,
  isLoading,
}: {
  items: MentionItem[]
  command: (item: MentionItem) => void
  selectedIndex: number
  setSelectedIndex: (i: number) => void
  isLoading?: boolean
}) {
  if (items.length === 0) {
    return (
      <div className="min-w-56 max-w-96">
        <div className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-sm leading-5 cursor-default">
          <div className="flex-1 truncate">
            <div className="truncate text-gray-500">Loading...</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-w-56 max-w-96 max-h-64 overflow-auto">
      {isLoading && (
        <div className="absolute right-2 top-2 flex items-center gap-2 pointer-events-none">
          <div
            className="h-4 w-4 rounded-full border border-gray-500 border-t-transparent animate-spin"
            aria-hidden="true"
          />
          <span className="sr-only">Loading suggestions…</span>
        </div>
      )}
      {items.map((item, i) => (
        <button
          key={item.id}
          data-idx={i}
          className={cn(
            "w-full px-3 py-1.5 text-left flex items-center gap-2",
            "text-sm leading-5",
            "hover:bg-gray-50 focus:bg-gray-50",
            i === selectedIndex ? "bg-gray-100" : "",
            "focus:outline-none focus:ring-1 focus:ring-gray-200",
          )}
          onMouseEnter={() => setSelectedIndex(i)}
          onMouseDown={(e) => {
            e.preventDefault()
            command(item)
          }}>
          <div className="flex-1 truncate">
            <div className="truncate font-medium text-gray-900">{item.label || item.path}</div>
            {item.subtitle && <div className="text-xs text-gray-500 truncate">{item.subtitle}</div>}
          </div>
        </button>
      ))}
    </div>
  )
}

export { debouncedFetchMentionItems, type MentionItem, SuggestionList }
