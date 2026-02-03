import { useComposeStore } from "@/stores/compose-store"
import { useWorkspaceStore } from "@/stores/workspace-store"
import type { FileListResponse } from "@/types/s3"
import { IconFolder } from "@tabler/icons-react"
import dayjs from "dayjs"

import FileTypeIcon from "@/components/icons/file-type-icon"
import { DEFAULT_DOCUMENT_NAME, getDriveName } from "@/lib/constants"
import { debouncePromise } from "@/lib/functions"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"

type MentionItem = {
  id: string
  label: string
  subtitle?: string
  path?: string
  isFolder?: boolean
  updatedAt?: string
  isLongDocument?: boolean
}

const toRelativeTime = (date: string) => {
  if (!date) return ""
  return dayjs().to(dayjs.utc(dayjs.utc(date).toISOString()).toISOString())
}

function getMostRecentDate(dates: (string | null | undefined)[]): string {
  const validDates = dates.filter((d): d is string => !!d)
  if (validDates.length === 0) return ""
  return validDates.reduce((latest, current) => (dayjs(current).isAfter(dayjs(latest)) ? current : latest))
}

function getTabItems(query: string) {
  const { tabs } = useWorkspaceStore.getState()
  const currentTabs: MentionItem[] = tabs
    .filter((tab) => tab.metadata)
    .map((tab) => ({
      id: tab.metadata!.id,
      label: tab.metadata!.virtualPath.split("/").pop() || tab.metadata!.id,
      subtitle: tab.metadata!.virtualPath,
      path: tab.metadata!.virtualPath,
      isFolder: false,
      updatedAt: "Tab",
      isLongDocument: tab.metadata!.isLongDocument ?? false,
    }))

  if (!useWorkspaceStore.getState().currentTab?.metadata?.id) {
    currentTabs.unshift({
      id: "__new_tab__",
      label: DEFAULT_DOCUMENT_NAME,
      path: "tabs",
      subtitle: "tabs",
      isFolder: false,
      updatedAt: "New Tab",
    })
  }
  const tabItems = currentTabs.filter(
    (item) => !query || item.label.toLowerCase().includes(query) || item.path?.toLowerCase().includes(query),
  )
  return tabItems
}

function getAttachmentItems(query: string) {
  const { attachments } = useComposeStore.getState()
  return attachments
    .filter((attachment) => !query || attachment.name.toLowerCase().includes(query))
    .map((attachment) => ({
      id: attachment.documentId || "",
      label: attachment.name,
      subtitle: attachment.virtual_path,
      path: attachment.virtual_path,
      isFolder: attachment.type === "folder",
      updatedAt: "Attachment",
      isLongDocument: attachment.isLongDocument ?? false,
    }))
}

function getFolderName(path: string | undefined): string {
  if (!path) return ""
  const segments = path.split("/").filter(Boolean)
  return segments.at(-1)?.toLowerCase() || ""
}

const MAX_MATCHING_FOLDERS = 3

function reorderWithMatchingFolders(items: MentionItem[], query: string): MentionItem[] {
  if (!query) return items

  const normalizedQuery = query.toLowerCase().trim()
  const matchingFolders: MentionItem[] = []
  const otherItems: MentionItem[] = []

  for (const item of items) {
    const isMatchingFolder = item.isFolder && getFolderName(item.path).startsWith(normalizedQuery)
    if (isMatchingFolder && matchingFolders.length < MAX_MATCHING_FOLDERS) {
      matchingFolders.push(item)
    } else if (!isMatchingFolder) {
      otherItems.push(item)
    }
    // Skip matching folders beyond MAX_MATCHING_FOLDERS
  }

  if (matchingFolders.length === 0) return items
  return [...matchingFolders, ...otherItems]
}

let inflight: AbortController | null = null
async function fetchMentionItems(query: string): Promise<MentionItem[]> {
  if (inflight) inflight.abort()
  inflight = new AbortController()
  const queryLower = query.toLowerCase()

  const tabItems = getTabItems(queryLower)
  const attachmentItems = getAttachmentItems(queryLower)
  const searchParams = {
    query: query,
    depth: "0",
    limit: 20,
    sort_by: "most_recent",
    include_folders: true,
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
    updatedAt: toRelativeTime(getMostRecentDate([d.lastOpenedAt, d.updatedAt, d.createdAt])),
    isLongDocument: d.isLongDocument ?? false,
  }))

  const reorderedApiItems = reorderWithMatchingFolders(apiItems, query)
  const allItems = [...tabItems, ...attachmentItems, ...reorderedApiItems]
  const seenIds = new Set<string>()
  const deduplicatedItems = allItems
    .filter((item) => {
      if (!item.id || seenIds.has(item.id)) return false
      seenIds.add(item.id)
      return true
    })
    .map((item) => {
      if (!item.subtitle) return { ...item, subtitle: "" }
      const parts = item.subtitle.split("/")
      if (parts.length <= 1) return { ...item, subtitle: "" }
      // Convert root folder name (documents -> Personal, shared-drives -> Shared Drives)
      const driveName = getDriveName(parts[0])
      const folderParts = parts.slice(1, -1) // folders between root and filename
      if (folderParts.length === 0) {
        return { ...item, subtitle: `${driveName}/` }
      }
      if (folderParts.length <= 2) {
        return { ...item, subtitle: `${driveName}/${folderParts.join("/")}/` }
      }
      // Truncate long paths: show root + ... + last folder
      const lastFolder = folderParts[folderParts.length - 1]
      return { ...item, subtitle: `${driveName}/.../${lastFolder}/` }
    })
  return deduplicatedItems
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
  return (
    <div className="min-w-56 max-w-[28rem] max-h-108 overflow-auto">
      {items.length === 0 ? (
        <div className="min-w-56 max-w-[28rem]">
          <div className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-sm leading-5 cursor-default">
            <div className="flex-1 truncate">
              <div className="truncate text-gray-500">{isLoading ? "Loading..." : "No results"}</div>
            </div>
          </div>
        </div>
      ) : (
        items.map((item, i) => (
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
            {item.isFolder ? (
              <IconFolder className="size-4 text-primary shrink-0" />
            ) : (
              <FileTypeIcon name={item.label} className="size-4 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <div className="truncate font-medium text-gray-900">{item.label || item.path}</div>
              {item.subtitle && (
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <div
                    className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-left"
                    style={{ direction: "rtl", textAlign: "left" }}>
                    <span style={{ direction: "ltr" }}>{item.subtitle}</span>
                  </div>
                  {item.updatedAt && <div className="shrink-0">{item.updatedAt}</div>}
                </div>
              )}
            </div>
          </button>
        ))
      )}
      <div
        className={cn("sticky bottom-0 inset-x-0", "bg-white/95 backdrop-blur", "px-3 py-1")}
        role="status"
        aria-live="polite">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span className="sr-only">Loading suggestions...</span>
          <span
            className={cn("w-full inline-flex justify-center gap-1 ", !isLoading && "opacity-0")}
            aria-hidden="true">
            <span className="dot" />
            <span className="dot" />
            <span className="dot" />
          </span>
        </div>
      </div>
    </div>
  )
}

export { debouncedFetchMentionItems, type MentionItem, SuggestionList }
