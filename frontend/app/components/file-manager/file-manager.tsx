import { Fragment, useEffect, useMemo, useState } from "react"
import { useFileOperations } from "@/hooks/use-file-operations"
import useGoogleToken from "@/hooks/use-google-token"
import { useMoveFiles } from "@/hooks/use-move-files"
import { S3Folder, S3FolderExtensions, uploadDocument } from "@/services/allServices"
import { useFileStore } from "@/stores/file-store"
import type { FileListPageData, S3File } from "@/types/s3"
import {
  IconBrandGoogleDrive,
  IconCaretDownFilled,
  IconChevronLeft,
  IconChevronsRight,
  IconCloud,
  IconDots,
  IconFile,
  IconFolder,
  IconHome,
  IconLoader2,
  IconPlus,
  IconSearch,
} from "@tabler/icons-react"
import { isServer, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import { usePostHog } from "posthog-js/react"
import { Form, useLocation, useNavigate, useSearchParams } from "react-router"

import gettingStarted from "@/components/file-manager/getting-started.json"
import GoogleDrivePicker from "@/components/file-manager/google-drive-picker.client"
import { Button } from "@/components/ui/button"
import { DEFAULT_DOCUMENT_NAME } from "@/lib/constants"
import { stripTrailingSlash } from "@/lib/fileUtils"
import { debounce } from "@/lib/functions"
import apiClient from "@/lib/ky"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import NewFolderDialog from "../file-manager/new-folder-dialog"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import FileList from "./file-list"
import ImportProgress from "./import-progress"
import RootFolderView from "./root-folder-view"
import UploadProgress from "./upload-progress"

export default function FileManager() {
  const location = useLocation()
  const queryClient = useQueryClient()
  const pathname = location.pathname
  const pathParts = decodeURI(pathname).split("/").filter(Boolean) // Remove empty strings
  const [searchParams, setSearchParams] = useSearchParams()
  sessionStorage.setItem("latestDocumentsPath", pathname)

  // Check if we're at the root level (just /files)
  const isRootLevel = pathParts.length === 1 && pathParts[0] === "files"

  // Determine drive type from path
  const isPersonalDrive = pathParts[0] === "files" && pathParts[1] === "personal"
  const isSharedDrive = pathParts[0] === "files" && pathParts[1] === "shared-drives"

  // Build currentPath: remove "files" and map route to backend path
  const currentPath: string[] = []
  if (isSharedDrive) {
    // For shared-drives: ["files", "shared-drives", "folder1", ...] -> ["shared-drives", "folder1", ...]
    currentPath.push("shared-drives")
    if (pathParts.length > 2) {
      currentPath.push(...pathParts.slice(2))
    }
  } else if (isPersonalDrive) {
    // For personal: ["files", "personal", "folder1", ...] -> ["documents", "folder1", ...]
    currentPath.push(S3Folder.DOCUMENTS)
    if (pathParts.length > 2) {
      currentPath.push(...pathParts.slice(2))
    }
  } else if (!isRootLevel) {
    // Legacy fallback: if path doesn't start with "personal" or "shared-drives", assume it's documents
    // This handles old routes like /files/folder1 -> ["documents", "folder1"]
    currentPath.push(S3Folder.DOCUMENTS)
    if (pathParts.length > 1) {
      currentPath.push(...pathParts.slice(1))
    }
  }

  console.log("DEBUG: pathname=", pathname, "pathParts=", pathParts, "currentPath=", currentPath)

  const query = searchParams.get("q")
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [showGoogleDrive, setShowGoogleDrive] = useState(searchParams.has("drive"))
  const token = useGoogleToken()
  const posthog = usePostHog()
  const { createFolder, uploadProgress, handleFileUpload, resetFileProgress } = useFileOperations(
    currentPath,
    query ?? "",
  )
  const navigate = useNavigate()
  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      const content = JSON.stringify(gettingStarted)
      const file = new File([content], DEFAULT_DOCUMENT_NAME, { type: "application/json" })
      const documentMeta = await uploadDocument(file, query ? "" : currentPath.join("/"))
      await queryClient.invalidateQueries({ queryKey: ["files", query ? "" : currentPath] })
    },
  })
  const { selection, setSelection, draggedFiles, setDraggedFiles, clearSelection } = useFileStore()
  const [isSearching, setIsSearching] = useState(Boolean(query))
  const debouncedSetSearchParams = useMemo(() => debounce(setSearchParams, 500), [])
  const { mutate: moveFiles } = useMoveFiles({ onSuccess: () => clearSelection() })

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // "Select all files" hotkey
      if ((e.metaKey || e.ctrlKey) && e.key === "a") {
        const activeElement = document.activeElement
        if (activeElement && (activeElement.tagName === "INPUT" || activeElement.tagName === "TEXTAREA")) {
          return
        }
        e.preventDefault()
        // Get current sort from store to match the exact query key
        const { sort } = useFileStore.getState()
        const queryData = queryClient.getQueryData<InfiniteData<FileListPageData>>([
          "files",
          currentPath,
          query ?? "",
          sort,
        ])
        // Flatten all pages into a single array (matching use-file-list.ts select function)
        const files = queryData?.pages.flatMap((page) => page.files) ?? []
        if (files.length > 0) {
          setSelection(files.map((file) => file.documentId))
        }
      }

      // Un-select all files
      if (e.key === "Escape") {
        if (selection.length > 0) {
          e.preventDefault()
          clearSelection()
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [query, currentPath, queryClient, selection])

  return (
    <div className="min-h-screen flex flex-col gap-8 p-6">
      {/* Top Navigation Bar */}
      <header className="flex items-center justify-between">
        {query ? (
          <div className="flex items-center gap-2 text-xl font-semibold text-[#333333] capitalize">
            <Button
              size="icon"
              variant="ghost"
              className="[&>svg]:size-6 size-8"
              onClick={() => {
                setIsSearching(false)
                setSearchParams((params) => (params.delete("q"), params))
              }}>
              <IconChevronLeft />
            </Button>
            Search Results
          </div>
        ) : isRootLevel ? (
          <div className="flex items-center gap-2 text-xl font-semibold text-[#333333]">
            <IconHome style={{ width: "1.75rem", height: "1.75rem" }} />
            <span>Documents</span>
          </div>
        ) : (
          <Breadcrumbs
            path={currentPath}
            setPath={(path) => {
              if (path.length > 1) {
                const pathStr = path.slice(1).join("/")
                if (path[0] === "shared-drives") {
                  navigate("/files/shared-drives/" + pathStr)
                } else {
                  navigate("/files/personal/" + pathStr)
                }
              } else {
                if (path[0] === "shared-drives") {
                  navigate("/files/shared-drives")
                } else {
                  navigate("/files/personal")
                }
              }
              clearSelection()
            }}
            draggedFiles={draggedFiles}
            onDrop={(destinationPath) => {
              if (draggedFiles.length > 0) {
                moveFiles({ filesToMove: draggedFiles, destinationFolder: destinationPath })
                setDraggedFiles([])
              }
            }}
          />
        )}
        <div className="flex items-center gap-3">
          <div className={cn("relative transition-[width]", isSearching ? "w-60" : "w-10")}>
            <Form method="get">
              {isSearching && (
                <Input
                  data-testid="search-input"
                  name="q"
                  defaultValue={query ?? ""}
                  onBlur={(e) => {
                    if (!e.currentTarget.value) {
                      setIsSearching(false)
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      if (!e.currentTarget.value) {
                        setIsSearching(false)
                      }
                    }
                  }}
                  onChange={(e) => debouncedSetSearchParams({ q: e.currentTarget.value })}
                  className="focus:ring-0! focus:ring-offset-0!"
                  autoFocus
                />
              )}
              <Button
                data-testid="search-button"
                variant={isSearching ? "ghost" : "outline"}
                className={cn(
                  "absolute top-1/2 -translate-y-1/2 [&>svg]:size-5 p-2",
                  isSearching ? "size-8 right-1" : "size-10 right-0",
                )}
                onClick={(e) => {
                  if (!isSearching) {
                    e.preventDefault()
                    setIsSearching(true)
                  }
                }}>
                <IconSearch />
              </Button>
            </Form>
          </div>
          <Popover open={isUploadOpen} onOpenChange={setIsUploadOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="p-2 pl-3 gap-1 bg-[#F6F7F8] border-1 font-medium">
                Upload
                <IconCaretDownFilled />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="max-h-min w-60 p-1 rounded-xl" align="end">
              <Button variant="ghost" className="h-12 p-2 [&_svg]:size-6 w-full justify-start relative">
                <input
                  type="file"
                  data-testid="upload-folder"
                  className="absolute inset-0 opacity-0 cursor-pointer file:cursor-pointer"
                  title=""
                  // @ts-expect-error input element doesn't have types for this
                  webkitdirectory=""
                  onChange={(e) => {
                    const files = e.target.files ?? []
                    handleFileUpload(files, query ? [] : currentPath)
                    setIsUploadOpen(false)

                    posthog?.capture("folder_upload", {
                      files_count: files.length,
                      current_path: currentPath.join("/"),
                      is_search: !!query,
                    })
                  }}
                />
                <IconFolder />
                Upload Folder
              </Button>
              <Button variant="ghost" className="h-12 p-2 [&_svg]:size-6 w-full justify-start relative">
                <input
                  type="file"
                  data-testid="upload-file"
                  className="absolute inset-0 opacity-0 cursor-pointer file:cursor-pointer"
                  title=""
                  onChange={(e) => {
                    const files = e.target.files ?? []
                    handleFileUpload(files, query ? [] : currentPath)
                    setIsUploadOpen(false)

                    posthog?.capture("file_upload", {
                      files_count: files.length,
                      current_path: currentPath.join("/"),
                      is_search: !!query,
                    })
                  }}
                  multiple
                  accept={S3FolderExtensions[S3Folder.DOCUMENTS]?.map((ext) => `.${ext}`).join(",")}
                />
                <IconFile />
                Upload Files
              </Button>
              <Button
                variant="ghost"
                data-testid="upload-from-google-drive"
                className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                onClick={async () => {
                  setIsUploadOpen(false)
                  if (token) {
                    setShowGoogleDrive(true)
                  } else {
                    const supabase = createClient()
                    const session = await supabase.auth.getSession()
                    const domain = new URL(import.meta.env.VITE_API_URL).hostname.split(".").slice(-2).join(".")
                    document.cookie = `token=${session.data.session?.access_token}; SameSite=None; Domain=${domain}; Secure`
                    window.location.assign(`${import.meta.env.VITE_API_URL}/google/?next=${window.location.toString()}`)
                  }
                }}>
                <IconBrandGoogleDrive />
                {token ? "From Google Drive" : "Connect to Google Drive"}
              </Button>
              <Button variant="ghost" className="h-12 p-2 [&_svg]:size-6 w-full justify-start" disabled>
                <IconCloud />
                Connect to external source
              </Button>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button data-testid="new-file-button" variant="primary" className="px-3 py-2">
                <IconPlus />
                New
              </Button>
            </PopoverTrigger>
            <PopoverContent className="max-h-min p-1 w-60 rounded-xl" align="end">
              <NewFolderDialog createFolder={createFolder} />
              <Button
                variant="ghost"
                className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                disabled={isPending}
                onClick={() => mutate()}>
                {isPending ? <IconLoader2 className="animate-spin" /> : <IconFile />}
                New Document
              </Button>
            </PopoverContent>
          </Popover>
        </div>
        {!isServer && (
          <GoogleDrivePicker
            title="Select File/Folder to Import"
            token={token}
            open={showGoogleDrive}
            onClose={() => {
              setShowGoogleDrive(false)
              navigate(pathname, { replace: true })
            }}
            onPick={async (files) => {
              const filesToImport = files.map((file) => ({
                file_id: file.id,
                file_name: file.name,
                file_path: query ? (isSharedDrive ? "shared-drives" : S3Folder.DOCUMENTS) : currentPath.join("/"),
                mime_type: file.mimeType,
              }))
              await apiClient.post("google/files/import", { json: filesToImport })
              await queryClient.refetchQueries({ queryKey: ["import", "progress"] })
              await queryClient.invalidateQueries({
                queryKey: ["files", query ? (isSharedDrive ? ["shared-drives"] : ["documents"]) : currentPath],
              })
            }}
          />
        )}
      </header>

      {isRootLevel && !query ? <RootFolderView /> : <FileList />}

      <div className="flex flex-col gap-2 fixed bottom-[1%] right-0 p-4">
        <ImportProgress />
        <UploadProgress fileProgress={uploadProgress} resetUploadProgress={resetFileProgress} />
      </div>
    </div>
  )
}

type BreadcrumbsProps = {
  path: string[]
  setPath: (path: string[]) => void
  draggedFiles?: S3File[]
  onDrop?: (destinationPath: string) => void
}

function Breadcrumbs({ path, setPath, draggedFiles, onDrop }: BreadcrumbsProps) {
  const navigate = useNavigate()
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const isDragging = draggedFiles && draggedFiles.length > 0

  function canDropOnPath(targetPathArray: string[]): boolean {
    if (!draggedFiles || draggedFiles.length === 0) return false
    const targetPath = targetPathArray.join("/")
    const currentPath = path.join("/")
    // Cannot drop onto current folder (files are already there)
    if (targetPath === currentPath) return false
    // Cannot drop a folder into itself or its children
    for (const file of draggedFiles) {
      if (file.isFolder) {
        const filePath = stripTrailingSlash(file.path)
        if (targetPath === filePath || targetPath.startsWith(filePath + "/")) {
          return false
        }
      }
    }
    return true
  }

  function handleDragOver(e: React.DragEvent, targetPathArray: string[], index: number) {
    if (!isDragging) return
    if (!canDropOnPath(targetPathArray)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
    if (dragOverIndex !== index) {
      setDragOverIndex(index)
    }
  }

  function handleDragLeave(e: React.DragEvent) {
    const relatedTarget = e.relatedTarget as HTMLElement | null
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setDragOverIndex(null)
    }
  }

  function handleDrop(e: React.DragEvent, targetPathArray: string[]) {
    e.preventDefault()
    setDragOverIndex(null)
    if (!canDropOnPath(targetPathArray)) return
    onDrop?.(targetPathArray.join("/"))
  }

  const rootLabel = path[0] === "shared-drives" ? "Shared Drives" : "Personal"

  return (
    <div className="flex items-center gap-2 text-xl font-semibold text-[#333333] capitalize">
      <Button
        data-testid="home-button-in-breadcrumbs"
        variant="ghost"
        size="icon"
        className={cn("size-9 cursor-pointer")}
        onClick={() => navigate("/files")}>
        <IconHome style={{ width: "1.75rem", height: "1.75rem" }} />
      </Button>
      <IconChevronsRight className="size-6 stroke-[1.5]" />
      <Button
        variant="link"
        size="sm"
        className={cn("font-semibold text-base w-min px-1 rounded", dragOverIndex === 0 && "bg-primary/20")}
        onClick={() => {
          if (path[0] === "shared-drives") {
            navigate("/files/shared-drives")
          } else {
            navigate("/files/personal")
          }
        }}
        onDragOver={(e) => handleDragOver(e, [path[0]], 0)}
        onDragLeave={handleDragLeave}
        onDrop={(e) => handleDrop(e, [path[0]])}>
        {rootLabel}
      </Button>
      {path.length > 5 && (
        <>
          <IconChevronsRight className="size-6 stroke-[1.5]" />
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <IconDots />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="flex flex-col max-h-min p-1 w-max rounded-xl" align="start">
              {path.slice(1, -3).map((part, idx) => (
                <Button
                  key={part}
                  variant="ghost"
                  size="sm"
                  className="flex-1 p-2 justify-start"
                  onClick={() => setPath(path.slice(0, idx + 2))}>
                  {part}
                </Button>
              ))}
            </PopoverContent>
          </Popover>
        </>
      )}
      {path.slice(path.length > 5 ? -3 : 1).map((part, idx) => {
        const actualIndex = path.length > 5 ? path.length - 3 + idx : idx + 1
        const targetPathArray = path.slice(0, actualIndex + 1)

        return (
          <Fragment key={part}>
            <IconChevronsRight className="size-6 stroke-[1.5]" />
            <Button
              variant="link"
              size="sm"
              className={cn(
                "font-semibold text-base w-min px-1 rounded",
                dragOverIndex === actualIndex && "bg-primary/20",
              )}
              onClick={() => setPath(targetPathArray)}
              onDragOver={(e) => handleDragOver(e, targetPathArray, actualIndex)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, targetPathArray)}>
              {part}
            </Button>
          </Fragment>
        )
      })}
    </div>
  )
}
