import { Fragment, useState } from "react"
import useDocxFile from "@/hooks/use-docx-file"
import useDownloadFile from "@/hooks/use-download-file"
import { useFileManager } from "@/hooks/use-file-manager"
import useGoogleToken from "@/hooks/use-google-token"
import useTabs from "@/hooks/use-tabs"
import { S3Folder, S3FolderExtensions, uploadToKnowledgeBase } from "@/services/allServices"
import {
  IconArrowDown,
  IconArrowForward,
  IconArrowUp,
  IconBrandGoogleDrive,
  IconCaretDownFilled,
  IconChevronsRight,
  IconCloud,
  IconCloudUpload,
  IconDots,
  IconDownload,
  IconEdit,
  IconFile,
  IconFolder,
  IconHome,
  IconLoader2,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconX,
} from "@tabler/icons-react"
import { isServer, useMutation, useQueryClient } from "@tanstack/react-query"
import { createPortal } from "react-dom"
import { useDropzone } from "react-dropzone"
import { useLocation, useNavigate } from "react-router"
import { toast } from "sonner"

import gettingStarted from "@/components/file-manager/getting-started.json"
import GoogleDrivePicker from "@/components/file-manager/google-drive-picker.client"
import { Button } from "@/components/ui/button"
import { DEFAULT_DOCUMENT_NAME } from "@/lib/constants"
import dayjs from "@/lib/dayjs"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"
import DeleteConfirmation from "../file-manager/delete-confirmation"
import NewFolderDialog from "../file-manager/new-folder-dialog"
import FileTypeIcon from "../icons/file-type-icon"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { ScrollArea } from "../ui/scroll-area"
import { Skeleton } from "../ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import ImportProgress from "./import-progress"
import MoveDestinationSelector from "./move-selector"
import RenameDialog from "./rename-dialog"
import UploadProgress from "./upload-progress"

export default function FileManager() {
  const location = useLocation()
  const pathname = location.pathname
  const queryClient = useQueryClient()
  const currentPath = decodeURI(pathname).split("/")
  const searchParams = new URLSearchParams(location.search)
  currentPath.splice(0, 2, "documents")
  const [selectedFiles, setSelectedFiles] = useState<string[]>([])
  const [showGoogleDrive, setShowGoogleDrive] = useState(searchParams.has("drive"))
  const token = useGoogleToken()
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const [openPopoverId, setOpenPopoverId] = useState<string | null>(null)
  const [moveDialog, setMoveDialog] = useState<{
    open: boolean
    documentId: string
    isFolder: boolean
    path: string
    name: string
  } | null>(null)
  const { openById } = useTabs()
  const { files, createFolder, uploadProgress, handleFileUpload, handleDelete, isLoading, resetFileProgress } =
    useFileManager({
      path: currentPath,
      sort,
    })
  const navigate = useNavigate()
  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      const content = JSON.stringify(gettingStarted)
      const file = new File([content], DEFAULT_DOCUMENT_NAME, { type: "application/json" })
      const { document_id, file_path } = await uploadToKnowledgeBase(file, currentPath.join("/"))
      await queryClient.invalidateQueries({ queryKey: ["files", currentPath] })
      openById(document_id)
    },
  })

  const { mutate: moveDocumentOrFolder, isPending: isMoving } = useMutation({
    mutationFn: async ({
      documentId,
      destinationFolder,
      fileName,
    }: {
      documentId: string
      destinationFolder: string
      fileName: string
    }) => {
      const newVirtualPath = `${destinationFolder}/${fileName}`
      await apiClient.post("kb-document/rename", {
        json: {
          document_id: documentId,
          new_virtual_path: newVirtualPath,
        },
      })
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["files", currentPath] })
      const destinationPath = variables.destinationFolder.split("/")
      queryClient.invalidateQueries({ queryKey: ["files", destinationPath] })

      setMoveDialog(null)
      toast.success("File moved successfully")
    },
    onError: (error) => {
      console.error("Move failed:", error)
      toast.error("Failed to move file")
    },
  })

  const { openDocxFile, docxDocumentId, docxPath } = useDocxFile({
    callback: openById,
  })

  const { download, isDownloading } = useDownloadFile()

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    noClick: true,
    onDrop(files) {
      handleFileUpload(files, currentPath)
    },
  })

  function removeFromSelected(documentId: string) {
    setSelectedFiles((old) => old.filter((oldDocumentId) => oldDocumentId !== documentId))
  }

  return (
    <div className="min-h-screen flex flex-col gap-8 p-6">
      {/* Top Navigation Bar */}
      <header className="flex items-center justify-between">
        <Breadcrumbs
          path={currentPath}
          setPath={(path) => {
            if (path.length > 1) {
              navigate("/files/" + path.slice(1).join("/"))
            } else {
              navigate("/files")
            }

            setSelectedFiles([])
          }}
        />
        <div className="flex items-center gap-3">
          {/* <Button size="icon" variant="outline" className="[&_svg]:size-6 size-10 p-3">
            <IconSearch strokeWidth={1.5} />
          </Button> */}

          <Popover>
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
                  onChange={(e) => handleFileUpload(e.target.files ?? [], currentPath)}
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
                  onChange={(e) => handleFileUpload(e.target.files ?? [], currentPath)}
                  multiple
                  accept={S3FolderExtensions[S3Folder.DOCUMENTS]?.map((ext) => `.${ext}`).join(",")}
                />
                <IconFile />
                Upload File
              </Button>
              <Button
                variant="ghost"
                data-testid="upload-from-google-drive"
                className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                onClick={async () => {
                  if (token) {
                    setShowGoogleDrive(true)
                  } else {
                    window.location.assign("/drive?next=" + window.location.toString())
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
              <Button variant="primary" className="px-3 py-2">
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
        {showGoogleDrive &&
          !isServer &&
          createPortal(
            <GoogleDrivePicker
              title="Select File/Folder to Import"
              token={token}
              onClose={() => {
                setShowGoogleDrive(false)
                navigate(pathname, { replace: true })
              }}
              onPick={async (files) => {
                const largeFiles = files.filter((file) => file.sizeBytes >= 1_00_00_000) // 10MB
                for (const largeFile of largeFiles) {
                  toast.error(`${largeFile.name} Cannot be imported`, {
                    description: "Maximum allowed file size is 10MB",
                  })
                }
                const filesToImport = files
                  .filter((file) => file.sizeBytes < 1_00_00_000) // 10MB
                  .map((file) => ({
                    file_id: file.id,
                    mime_type: file.mimeType,
                    path: [...currentPath, file.name].join("/"),
                  }))
                await apiClient.post("google/files/import", { json: filesToImport })
                await queryClient.refetchQueries({ queryKey: ["import", "progress"] })
                await queryClient.invalidateQueries({ queryKey: ["files", currentPath] })
              }}
            />,
            document.body,
            "drive-dialog",
          )}
      </header>

      <main>
        {/* Document Table */}
        <div
          {...getRootProps({
            role: "list",
            className:
              "flex flex-col relative rounded-2xl bg-white py-2 border border-zinc-200 gap-3 focus-visible:outline-none",
          })}>
          <input {...getInputProps()} />
          {isDragActive && (
            <div className="absolute inset-0 bg-[#EAF2FF] bg-opacity-80 backdrop-blur-xs border border-dashed border-[#0061FD] flex flex-col gap-2 items-center justify-center text-[#0061FD] rounded-lg">
              <IconCloudUpload />
              <p className="text-sm">Drop your files here</p>
            </div>
          )}

          {/* Table Header */}
          <div className="grid grid-cols-[1.5fr_1fr_50px] gap-6 items-center py-1 px-3 border-b border-neutral-200 mx-6">
            <Button
              className="text-[#4f4f4f] font-medium flex items-center gap-2 max-w-min p-0"
              variant="link"
              onClick={() => {
                setSort((old) => ({ name: old.name === "desc" ? "asc" : "desc" }))
              }}>
              Name
              {sort.name && (sort.name === "asc" ? <IconArrowUp /> : <IconArrowDown />)}
            </Button>
            <Button
              className="text-[#4f4f4f] font-medium flex items-center gap-2 max-w-min p-0"
              variant="link"
              onClick={() => {
                setSort((old) => ({ updateDate: old.updateDate === "desc" ? "asc" : "desc" }))
              }}>
              Last Updated
              {sort.updateDate && (sort.updateDate === "asc" ? <IconArrowUp /> : <IconArrowDown />)}
            </Button>
            <div className="w-10"></div>
          </div>

          <ScrollArea className="h-[calc(100dvh_-_200px)] px-6" viewportClassName="[&>div]:h-full">
            {isLoading &&
              Array.from({ length: 5 })
                .fill(null)
                .map((_, idx) => (
                  <div key={idx} className={cn("grid grid-cols-[1.5fr_1fr_50px] gap-6 items-center py-3 px-2")}>
                    <div className="place-items-center flex align-center gap-6">
                      <Button
                        size="icon"
                        variant="secondary"
                        className="rounded-lg [&_svg]:size-5 pointer-events-none"
                        asChild>
                        <Skeleton className="rounded-md bg-neutral-300! select-none" />
                      </Button>
                      <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                    </div>
                    <div className="text-[#828282]">
                      <Skeleton className="h-5 w-1/4 bg-neutral-300 select-none" />
                    </div>
                    <div>
                      <Button variant="ghost" size="icon" className="text-[#828282] size-5">
                        <IconDots className="size-5" />
                      </Button>
                    </div>
                  </div>
                ))}
            {!isLoading && files.length === 0 && !isDragActive && (
              <div className="flex flex-col gap-2 items-center justify-center min-h-full">
                <IconCloudUpload />
                <p className="text-sm">Drag & Drop your files here</p>
                <p className="text-sm">or</p>
                <Button variant="link" className="h-4 px-2 [&_svg]:size-6 w-min justify-start relative underline">
                  <input
                    type="file"
                    className="absolute inset-0 opacity-0 file:cursor-pointer"
                    title=""
                    onChange={(e) => handleFileUpload(e.target.files ?? [], currentPath)}
                    multiple
                    accept={S3FolderExtensions[S3Folder.DOCUMENTS]?.map((ext) => `.${ext}`).join(",")}
                  />
                  Upload File
                </Button>
              </div>
            )}

            {/* Table Rows */}
            {!isLoading &&
              files.map((file, i) => (
                <div
                  role="listitem"
                  aria-description={file.name}
                  key={file.documentId}
                  className={cn(
                    "grid grid-cols-[1.5fr_1fr_50px] gap-6 items-center py-3 px-2 rounded-lg select-none cursor-pointer",
                    selectedFiles.includes(file.documentId) ? "bg-primary/10" : "hover:bg-[#f2f2f2]",
                  )}
                  onDoubleClick={async (e) => {
                    e.preventDefault()
                    if (e.metaKey || e.shiftKey || e.ctrlKey) {
                      return
                    }
                    if (file.isFolder) {
                      setSelectedFiles([])
                      navigate("/files/" + currentPath.slice(1).concat([file.name]).join("/"))
                    } else if (file.name.endsWith(".docx")) {
                      openDocxFile({ documentId: file.documentId, filePath: file.path })
                    } else {
                      openById(file.documentId)
                    }
                  }}
                  onClick={(e) => {
                    e.preventDefault()
                    if (!e.shiftKey && !e.metaKey) {
                      if (selectedFiles.includes(file.documentId)) {
                        removeFromSelected(file.documentId)
                      } else {
                        setSelectedFiles([file.documentId])
                      }
                    }
                    if (e.metaKey) {
                      if (selectedFiles.includes(file.documentId)) {
                        removeFromSelected(file.documentId)
                      } else {
                        setSelectedFiles((oldFiles) => oldFiles.concat([file.documentId]))
                      }
                    }
                    if (e.shiftKey) {
                      const lastSelectedFile = selectedFiles.at(-1)
                      if (lastSelectedFile) {
                        setSelectedFiles((oldFiles) => {
                          const index = files.findIndex((file) => file.documentId === lastSelectedFile)
                          let fileSlice = index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                          fileSlice = fileSlice.filter((file) => !oldFiles.includes(file.documentId))
                          return oldFiles.concat(fileSlice.map((file) => file.documentId))
                        })
                      } else {
                        setSelectedFiles([file.documentId])
                      }
                    }
                  }}>
                  <div className="place-items-center flex align-center gap-6 @container">
                    <Button
                      size="icon"
                      variant="secondary"
                      className={cn(
                        "rounded-lg min-w-12 [&_svg]:size-5 pointer-events-none",
                        file.isFolder
                          ? "[&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]"
                          : "[&_svg]:text-[#9747FF]! bg-[#E7DDFF] hover:bg-[#E7DDFF]",
                      )}>
                      {file.path === docxPath ? (
                        <IconLoader2 className="animate-spin" />
                      ) : file.isFolder ? (
                        <IconFolder />
                      ) : (
                        <FileTypeIcon name={file.name} />
                      )}
                    </Button>
                    <span className="text-[#08091B] truncate max-w-[100cqi]" title={file.name}>
                      {file.name}
                    </span>
                  </div>

                  <div className="text-[#08091B]">
                    <Tooltip>
                      <TooltipTrigger className="cursor-pointer">
                        {!file.isFolder && dayjs().to(file.uploadDate)}
                      </TooltipTrigger>
                      <TooltipContent>{dayjs(file.uploadDate).tz(dayjs.tz.guess()).format("lll")}</TooltipContent>
                    </Tooltip>
                  </div>

                  <div className="flex gap-2 items-center">
                    {file.isIngested === false ? (
                      <Tooltip>
                        <TooltipTrigger className="[&_svg]:size-5">
                          <IconRefresh className="animate-spin direction-reverse" />
                        </TooltipTrigger>
                        <TooltipContent>Indexing file for search...</TooltipContent>
                      </Tooltip>
                    ) : (
                      <span className="size-5 px-2.5" />
                    )}

                    <Popover
                      open={openPopoverId === file.documentId}
                      onOpenChange={(open) => setOpenPopoverId(open ? file.documentId : null)}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          data-testid="file-options"
                          className="text-[#828282] size-5 px-2"
                          onClick={(e) => {
                            e.stopPropagation()
                            setOpenPopoverId(file.documentId)
                          }}>
                          <IconDots className="size-5" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="flex flex-col w-40 p-1 rounded-xl">
                        <RenameDialog
                          documentId={file.documentId}
                          currentName={file.name}
                          currentPath={currentPath}
                          isFolder={file.isFolder}
                          onPopoverClose={() => setOpenPopoverId(null)}>
                          <Button
                            className="justify-start gap-4 p-2 rounded-xl"
                            variant="ghost"
                            onClick={(e) => e.stopPropagation()}>
                            <IconEdit />
                            Rename
                          </Button>
                        </RenameDialog>
                        <Button
                          className="justify-start gap-4 p-2 rounded-xl"
                          variant="ghost"
                          disabled={isMoving}
                          onClick={(e) => {
                            e.stopPropagation()
                            setMoveDialog({
                              open: true,
                              documentId: file.documentId,
                              isFolder: file.isFolder,
                              path: file.path,
                              name: file.name,
                            })
                            setOpenPopoverId(null)
                          }}>
                          {isMoving ? <IconLoader2 className="animate-spin" /> : <IconArrowForward />}
                          Move
                        </Button>
                        {!file.isFolder && (
                          <Button
                            className="justify-start gap-4 p-2 rounded-xl"
                            variant="ghost"
                            disabled={isDownloading}
                            onClick={(e) => {
                              e.stopPropagation()
                              download([file.documentId])
                              setOpenPopoverId(null)
                            }}>
                            {isDownloading ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
                            Download
                          </Button>
                        )}
                        <DeleteConfirmation
                          documentIds={[file.documentId]}
                          filenames={[file.name]}
                          handleDelete={(documentIds) => handleDelete(documentIds, removeFromSelected)}
                          onPopoverClose={() => setOpenPopoverId(null)}>
                          <Button
                            data-testid="delete-file"
                            className="justify-start p-2 gap-4 rounded-xl text-red-600 hover:text-red-600"
                            variant="ghost"
                            disabled={isDownloading}
                            onClick={(e) => {
                              e.stopPropagation()
                            }}>
                            <IconTrash />
                            Delete
                          </Button>
                        </DeleteConfirmation>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              ))}
          </ScrollArea>
        </div>

        {selectedFiles.length > 0 && (
          <div className="flex items-center gap-2 fixed bottom-0 mb-12 left-1/2 -translate-x-1/2 bg-primary text-white rounded-xl p-2 tabular-nums animate-in slide-in-from-bottom fade-in transition-all">
            <Button
              size="icon"
              variant="ghost"
              className="size-8 hover:text-primary"
              onClick={() => setSelectedFiles([])}>
              <IconX />
            </Button>
            {selectedFiles.length} item{selectedFiles.length > 1 && "s"} selected
            <DeleteConfirmation
              documentIds={selectedFiles}
              filenames={selectedFiles.map(
                (documentId) => files.find((file) => file.documentId === documentId)?.name || "",
              )}
              handleDelete={(documentIds) => handleDelete(documentIds, removeFromSelected)}>
              <Button size="icon" variant="ghost" disabled={isDownloading} className="size-8 hover:text-primary ml-2">
                <IconTrash />
              </Button>
            </DeleteConfirmation>
            <Button
              size="icon"
              variant="ghost"
              className="size-8 hover:text-primary"
              disabled={isDownloading}
              onClick={() => download(selectedFiles)}>
              {isDownloading ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
            </Button>
          </div>
        )}
      </main>
      <div className="flex flex-col gap-2 fixed bottom-[1%] right-0 p-4">
        <ImportProgress />
        <UploadProgress
          fileProgress={uploadProgress}
          resetUploadProgress={resetFileProgress}
          handleDelete={handleDelete}
        />
      </div>

      {moveDialog && (
        <MoveDestinationSelector
          open={moveDialog.open}
          onOpenChange={(open) => setMoveDialog(open ? moveDialog : null)}
          sourceDocumentId={moveDialog.documentId}
          sourceIsFolder={moveDialog.isFolder}
          sourcePath={moveDialog.path}
          onMove={(destinationFolder) => {
            moveDocumentOrFolder({
              documentId: moveDialog.documentId,
              destinationFolder: destinationFolder,
              fileName: moveDialog.name,
            })
          }}
        />
      )}
    </div>
  )
}

function Breadcrumbs({ path, setPath }: { path: string[]; setPath: (path: string[]) => void }) {
  return (
    <div className="flex items-center gap-2 text-xl font-semibold text-[#333333] capitalize">
      <Button variant="ghost" size="icon" className="size-9 cursor-pointer" onClick={() => setPath([path.at(0)!])}>
        <IconHome style={{ width: "1.75rem", height: "1.75rem" }} />
      </Button>
      {path.slice(1).map((part, idx) => (
        <Fragment key={part}>
          <IconChevronsRight className="size-6 stroke-[1.5]" />
          <Button
            variant="link"
            size="sm"
            className="font-semibold text-base w-min px-0"
            onClick={() => setPath(path.slice(0, idx + 2))}>
            {part}
          </Button>
        </Fragment>
      ))}
    </div>
  )
}
