import { S3Folder } from "@/services/allServices"
import type { FileListResponse, ImportProgress, S3File } from "@/types/s3"
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query"
import { useLocation } from "react-router"
import { toast } from "sonner"

import { INGESTION_TIMEOUT_MINUTES } from "@/lib/constants"
import dayjs from "@/lib/dayjs"
import apiClient from "@/lib/ky"

function sorter(sort: { [k: string]: "asc" | "desc" }) {
  return (files?: S3File[]) => {
    if (!files) {
      return files
    }

    return [...files].sort((a, b) => {
      // Prioritize folders over files
      if (a.isFolder && !b.isFolder) {
        return -1
      }
      if (!a.isFolder && b.isFolder) {
        return 1
      }

      // Both are folders or both are files, sort by selected criteria
      if (sort.updateDate) {
        return sortByUpdateDate(a, b, sort.updateDate) ? -1 : 1
      }
      if (sort.name) {
        return sortByName(a, b, sort.name)
      }
      return 0
    })
  }
}

function sortByName(a: S3File, b: S3File, direction: "asc" | "desc") {
  if (direction === "asc") {
    return a.name.localeCompare(b.name)
  } else {
    return a.name.localeCompare(b.name) * -1
  }
}

function sortByUpdateDate(a: S3File, b: S3File, direction: "asc" | "desc") {
  if (direction === "asc") {
    return dayjs(a.uploadDate).isBefore(b.uploadDate)
  } else {
    return dayjs(a.uploadDate).isAfter(b.uploadDate)
  }
}

export function useFileList({
  path,
  query = "",
  sort = { updateDate: "desc" },
}: {
  path: string[]
  query?: string
  sort: { [k: string]: "asc" | "desc" }
}) {
  const location = useLocation()
  const pathname = location.pathname
  const queryClient = useQueryClient()

  // Detect if we're at the true root (/files) for global search
  const pathParts = pathname.split("/").filter(Boolean)
  const isAtRootLevel = pathParts.length === 1 && pathParts[0] === "files"

  const { data, error, isFetching, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["files", path, query, sort],
    queryFn: async ({ pageParam }: { pageParam?: string }) => {
      try {
        const fullPath = path.join("/")
        const isSharedDrive = fullPath.startsWith("shared-drives")

        // Determine path for the request
        let requestPath = fullPath
        if (query && isAtRootLevel) {
          // Global search: user is searching from /files root, search across all drives
          requestPath = "all"
        }

        console.log(
          "DEBUG use-file-list: path=",
          path,
          "fullPath=",
          fullPath,
          "requestPath=",
          requestPath,
          "pathname=",
          pathname,
        )

        const searchParams: Record<string, string | number | boolean> = {
          path: requestPath,
          include_folders: true,
          query: query || "",
          depth: !query ? 1 : 0,
          limit: 100,
          sort_by: "updated_at",
          order: "desc",
        }

        if (pageParam) {
          searchParams.cursor = pageParam
        }

        const response = await apiClient
          .get("kb-document/list", {
            searchParams,
          })
          .json<FileListResponse>()

        // Transform the response to match the expected S3File format
        const transformedFiles = response.documents.map((item) => {
          const isProbablyfailed =
            (item.ingestionStatus === "pending" || item.ingestionStatus === "ingesting") &&
            dayjs().diff(dayjs.utc(item.updatedAt), "minutes") > INGESTION_TIMEOUT_MINUTES
          return {
            name: item.name,
            path: item.path,
            documentId: item.id,
            uploadDate: item.updatedAt
              ? dayjs.utc(item.updatedAt).toISOString()
              : item.createdAt
                ? dayjs.utc(item.createdAt).toISOString()
                : "",
            size: item.size,
            isFolder: item.isFolder,
            ingestionStatus: isProbablyfailed ? "failed" : item.ingestionStatus,
            isLongDocument: item.isLongDocument ?? false,
          }
        })

        // Get cursor from the last item's updatedAt (the field we're sorting by)
        const lastItem = response.documents[response.documents.length - 1]
        const lastCursor = lastItem?.updatedAt ? dayjs.utc(lastItem.updatedAt).toISOString() : undefined

        return {
          files: transformedFiles,
          has_more: response.has_more,
          last_cursor: lastCursor,
        }
      } catch (error) {
        console.error("Error fetching files:", error)
        toast.error("Error", {
          description: "Failed to load files. Please try again later.",
          dismissible: true,
          id: "file-list-load-error",
        })
        throw error
      }
    },
    getNextPageParam: (lastPage) => {
      if (lastPage.has_more && lastPage.last_cursor) {
        return lastPage.last_cursor
      }
      return undefined
    },
    initialPageParam: undefined,
    select: (data) => {
      // Flatten all pages into a single array
      const allFiles = data.pages.flatMap((page) => page.files)
      // Apply sorting
      return sorter(sort)(allFiles) ?? []
    },
    refetchInterval: (context) => {
      if (!pathname.startsWith("/files")) {
        return false
      }

      if (query) {
        return false
      }

      const state = queryClient.getQueryState<ImportProgress[]>(["import", "progress"])

      const importingFiles =
        state?.data?.filter(
          (file) => Object.keys(file.failed_files).length + file.imported_files.length !== file.total_files.length,
        ) ?? []

      if (importingFiles.length) {
        return 2000
      }

      // Check ingesting files from all pages
      const allFiles = context.state.data?.pages.flatMap((page) => page.files) ?? []
      const ingestingFiles = allFiles.filter(
        (file) => file.ingestionStatus === "ingesting" || file.ingestionStatus === "pending",
      )
      if (ingestingFiles.length) {
        return 2000
      }
      return false
    },
  })

  return {
    files: data ?? [],
    error,
    isLoading: isFetching && !isRefetching,
    isRefetching,
    fetchNextPage,
    hasNextPage: hasNextPage ?? false,
    isFetchingNextPage,
  }
}
