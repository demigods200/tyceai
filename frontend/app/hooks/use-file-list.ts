import { useEffect } from "react"
import { listDocumentsByPath } from "@/services/allServices"
import type { ImportProgress, S3File } from "@/types/s3"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useLocation } from "react-router"
import { toast } from "sonner"

import dayjs from "@/lib/dayjs"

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
  sort = { updateDate: "desc" },
}: {
  path: string[]
  sort: { [k: string]: "asc" | "desc" }
}) {
  const location = useLocation()
  const pathname = location.pathname
  const queryClient = useQueryClient()

  const { data, error, isFetching, isRefetching } = useQuery({
    queryKey: ["files", path],
    queryFn: async () => {
      try {
        const fullPath = path.join("/")
        const response = await listDocumentsByPath(fullPath, true)

        // Transform the response to match the expected S3File format
        const transformedFiles = response.documents.map((item) => ({
          name: item.name,
          path: item.path, // virtual_path
          documentId: item.document_id,
          uploadDate: item.uploadDate ? dayjs.utc(item.uploadDate).toISOString() : "",
          size: item.size.toString(),
          isFolder: item.isFolder,
          isIngested: item.isIngested,
        }))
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
    refetchInterval: (query) => {
      if (!pathname.startsWith("/files")) {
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

      const ingestingFiles = query.state.data?.filter((file) => file.isIngested === false) ?? []
      if (ingestingFiles.length) {
        return 2000 // refetch every 2 seconds
      }
      return false
    },
  })

  useEffect(() => {
    queryClient.setQueryData(["files", path], sorter(sort))
  }, [sort])

  return {
    files: data ?? [],
    error,
    isLoading: isFetching && !isRefetching,
  }
}
