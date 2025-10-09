import { useEffect, useRef } from "react"
import type { FileListResponse } from "@/types/s3"

import { debouncePromise } from "@/lib/functions"
import apiClient from "@/lib/ky"

type MentionItem = { id: string; label: string; subtitle?: string; path?: string; isFolder?: boolean }

let inflight: AbortController | null = null
async function fetchMentionItems(query: string): Promise<MentionItem[]> {
  if (inflight) inflight.abort()
  inflight = new AbortController()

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

  return res.documents
    .map((d) => ({ id: d.id, label: d.name, subtitle: d.path, path: d.path, isFolder: d.isFolder }))
    .sort((a, b) => Number(b.isFolder ?? false) - Number(a.isFolder ?? false))
}

const debouncedFetchMentionItems = debouncePromise(fetchMentionItems, 300)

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
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current?.querySelector<HTMLButtonElement>(`[data-idx="${selectedIndex}"]`)
    el?.scrollIntoView({ block: "nearest" })
  }, [selectedIndex, items])

  return (
    <div ref={containerRef} className="min-w-56 max-w-96 max-h-64 overflow-auto">
      {items.length === 0 ? (
        <div className="px-3 py-2 text-xs text-gray-500">{isLoading ? "Searching..." : "No matches"}</div>
      ) : (
        items.map((item, i) => (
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
        ))
      )}
    </div>
  )
}

export { debouncedFetchMentionItems, type MentionItem, SuggestionList }
