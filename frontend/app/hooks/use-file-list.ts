import { useEffect } from "react"
import { listDocumentsByPath, S3Folder } from "@/services/allServices"
import type { FileListResponse, ImportProgress, S3File } from "@/types/s3"
import { useQuery, useQueryClient } from "@tanstack/react-query"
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

    return files.sort((a, b) => {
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

  const { data, error, isFetching, isRefetching } = useQuery({
    queryKey: ["files", path, query],
    queryFn: async () => {
      try {
        const fullPath = path.join("/")
        const response = await apiClient
          .get("kb-document/list", {
            searchParams: {
              path: !query ? fullPath : S3Folder.DOCUMENTS,
              include_folders: true,
              query,
              depth: !query ? 1 : 0,
            },
          })
          .json<FileListResponse>()

        // Transform the response to match the expected S3File format
        const transformedFiles = response.documents.map((item) => {
          const isProbablyfailed =
            (item.ingestionStatus === "pending" || item.ingestionStatus === "ingesting") &&
            dayjs().diff(dayjs.utc(item.updatedAt), "minutes") > INGESTION_TIMEOUT_MINUTES
          return {
            name: item.name,
            path: item.path, // virtual_path
            documentId: item.id,
            uploadDate: item.createdAt ? dayjs.utc(item.createdAt).toISOString() : "",
            size: item.size.toString(),
            isFolder: item.isFolder,
            ingestionStatus: isProbablyfailed ? "failed" : item.ingestionStatus,
            isLongDocument: item.isLongDocument ?? false,
          }
        })
        return sorter(sort)(transformedFiles)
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

      const ingestingFiles =
        context.state.data?.filter(
          (file) => file.ingestionStatus === "ingesting" || file.ingestionStatus === "pending",
        ) ?? []
      if (ingestingFiles.length) {
        return 2000 // refetch every 2 seconds
      }
      return false
    },
  })

  useEffect(() => {
    queryClient.setQueryData(["files", path, query], sorter(sort))
  }, [sort, query])

  return {
    files: data ?? [],
    error,
    isLoading: isFetching && !isRefetching,
  }
}
