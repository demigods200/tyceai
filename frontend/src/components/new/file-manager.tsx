"use client"

import { Fragment, useState } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { useFileManager } from "@/hooks/use-file-manager"
import useGoogleToken from "@/hooks/use-google-token"
import { S3FolderExtensions } from "@/services/s3Service"
import {
  IconArrowDown,
  IconArrowUp,
  IconBrandGoogleDrive,
  IconCaretDownFilled,
  IconChevronsRight,
  IconCircleCheckFilled,
  IconCloud,
  IconDots,
  IconDownload,
  IconFile,
  IconFolder,
  IconHome,
  IconLoader2,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconTrash,
  IconX,
} from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"
import { createPortal } from "react-dom"
import { useDropzone } from "react-dropzone"

import gettingStartedDoc from "@/components/file-manager/getting-started.json"
import { Button } from "@/components/ui/button"
import dayjs from "@/lib/dayjs"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../file-manager/FileTypeIcon"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { Input } from "../ui/input"
import { Label } from "../ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Skeleton } from "../ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import UploadProgress from "./upload-progress"

const GoogleDrivePicker = dynamic(() => import("@/components/file-manager/GoogleDrivePicker"), { ssr: false })

export default function FileManager() {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [showGoogleDrive, setShowGoogleDrive] = useState(false)
  const [currentPath, setCurrentPath] = useState(["documents"])
  const token = useGoogleToken()
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const {
    files,
    createFolder,
    uploadProgress,
    handleFileUpload,
    handleDelete,
    handleDownload,
    isLoading,
    resetFileProgress,
  } = useFileManager({
    path: currentPath,
    sort,
  })
  const router = useRouter()
  const { mutate, isPending } = useMutation({
    mutationFn: async ({ document, fileName }: { document?: Record<string, unknown>; fileName?: string }) => {
      let content = ""
      if (document) {
        content = JSON.stringify(document)
      } else {
        content = JSON.stringify(gettingStartedDoc)
      }
      if (!fileName) {
        fileName = "New Document(1)." + TyceFile.Document
      }
      const file = new File([content], fileName, { type: "application/json" })
      await handleFileUpload([file], currentPath, true)
      const url = [...currentPath, file.name].join("/")
      router.push(`/workspace?documentUrl=${url}&mode=editor`)
      return
    },
  })

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    noClick: true,
    onDrop(files) {
      handleFileUpload(files, currentPath)
    },
  })

  return (
    <div className="min-h-screen flex flex-col gap-8 p-6">
      {/* Top Navigation Bar */}
      <header className="flex items-center justify-between">
        <Breadcrumbs
          path={currentPath}
          setPath={(path) => {
            setCurrentPath(path)
            setSelectedFiles([])
          }}
        />
        <div className="flex items-center gap-3">
          <Button size="icon" variant="outline" className="[&_svg]:size-6 size-10 p-3">
            <IconSearch strokeWidth={1.5} />
          </Button>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="p-2 pl-3 gap-1 bg-[#F6F7F8] border-1 font-medium">
                Upload
                <IconCaretDownFilled />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="max-h-min w-60 p-1 rounded-lg" align="end">
              <Button variant="ghost" className="h-12 p-2 [&_svg]:size-6 w-full justify-start relative">
                <input
                  type="file"
                  className="absolute inset-0 opacity-0"
                  // @ts-expect-error input element doesn't have types for this
                  webkitdirectory=""
                  onChange={(e) => handleFileUpload(e.target.files, currentPath)}
                />
                <IconFolder />
                Upload Folder
              </Button>
              <Button variant="ghost" className="h-12 p-2 [&_svg]:size-6 w-full justify-start relative">
                <input
                  type="file"
                  className="absolute inset-0 opacity-0"
                  onChange={(e) => handleFileUpload(e.target.files, currentPath)}
                  multiple
                  accept={S3FolderExtensions[currentPath.at(0)]?.map((ext) => `.${ext}`).join(",")}
                />
                <IconFile />
                Upload File
              </Button>
              <Button
                variant="ghost"
                className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                onClick={() => {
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
            <PopoverContent className="max-h-min p-1 w-60 rounded-lg" align="end">
              <NewFolderDialog createFolder={createFolder} />
              <Button
                variant="ghost"
                className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                disabled={isPending}
                onClick={() => mutate({})}>
                {isPending ? <IconLoader2 className="animate-spin" /> : <IconFile />}
                New File
              </Button>
            </PopoverContent>
          </Popover>
        </div>
        {showGoogleDrive &&
          createPortal(
            <GoogleDrivePicker
              title="Select File/Folder to Import"
              token={token}
              onClose={() => setShowGoogleDrive(false)}
              onPick={async (files) => {
                const filesToImport = files.map((file) => ({
                  file_id: file.id,
                  is_folder: file.type === "folder",
                  export: file.mimeType.startsWith("application/vnd.google-apps"),
                  path: [...currentPath, file.name].join("/"),
                }))
                await apiClient.post("google/files/import", { json: filesToImport })
              }}
            />,
            document.body,
          )}
      </header>

      <main>
        {/* Document Table */}
        <div
          {...getRootProps({
            className:
              "flex flex-col relative rounded-2xl bg-white py-2 px-6 border border-zinc-200 gap-3 focus-visible:outline-none",
          })}>
          <input {...getInputProps()} />
          {isDragActive && (
            <div className="absolute inset-0 bg-[#EAF2FF] bg-opacity-80 backdrop-blur-xs border border-dashed border-[#0061FD] flex items-center justify-center text-[#0061FD] rounded-lg">
              Drop files here
            </div>
          )}

          {/* Table Header */}
          <div className="grid grid-cols-[1.5fr_1fr_50px] gap-6 items-center py-1 px-3 border-b border-neutral-200">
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
              Last Update
              {sort.updateDate && (sort.updateDate === "asc" ? <IconArrowUp /> : <IconArrowDown />)}
            </Button>
            <div className="w-10"></div>
          </div>

          <div>
            {isLoading &&
              new Array(5).fill(null).map((_, idx) => (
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

            {/* Table Rows */}
            {!isLoading &&
              files.map((file, i) => (
                <div
                  key={file.path + file.name}
                  className={cn(
                    "grid grid-cols-[1.5fr_1fr_50px] gap-6 items-center py-3 px-2 hover:bg-[#f2f2f2] rounded-lg select-none",
                    selectedFiles.includes(file.name) && "bg-[#f2f2f2]",
                  )}
                  onDoubleClick={async (e) => {
                    e.preventDefault()
                    if (file.isFolder) {
                      setSelectedFiles([])
                      setCurrentPath(currentPath.concat([file.name]))
                    } else {
                      const fileParts = file.name.split(".")
                      const fileExtension = fileParts.pop()
                      const fileName = fileParts.join(".")

                      if (fileExtension === TyceFile.Document) {
                        const params = new URLSearchParams()
                        params.set("documentUrl", file.path)
                        params.set("mode", "editor")
                        router.push(`/workspace?${params.toString()}`)
                      } else if (fileExtension === "docx") {
                        const response = await apiClient
                          .post("document/convert", {
                            json: { path: file.path },
                          })
                          .json<{ document: Record<string, unknown> }>()
                        mutate({ document: response.document, fileName: [fileName, TyceFile.Document].join(".") })
                      } else {
                        console.log(`Cannot open file type: .${fileExtension}`)
                      }
                    }
                  }}
                  onClick={(e) => {
                    e.preventDefault()
                    if (!e.shiftKey && !e.metaKey) {
                      if (selectedFiles.includes(file.name)) {
                        setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.name))
                      } else {
                        setSelectedFiles([file.name])
                      }
                    }
                    if (e.metaKey) {
                      if (selectedFiles.includes(file.name)) {
                        setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.name))
                      } else {
                        setSelectedFiles((oldFiles) => oldFiles.concat([file.name]))
                      }
                    }
                    if (e.shiftKey) {
                      const lastSelectedFile = selectedFiles.at(-1)
                      if (lastSelectedFile) {
                        setSelectedFiles((oldFiles) => {
                          const index = files.findIndex((file) => file.name === lastSelectedFile)
                          let fileSlice = index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                          fileSlice = fileSlice.filter((file) => !oldFiles.includes(file.name))
                          return oldFiles.concat(fileSlice.map((file) => file.name))
                        })
                      } else {
                        setSelectedFiles([file.name])
                      }
                    }
                  }}>
                  <div className="place-items-center flex align-center gap-6">
                    <Button
                      size="icon"
                      variant="secondary"
                      className={cn(
                        "rounded-lg [&_svg]:size-5 pointer-events-none",
                        file.isFolder
                          ? "[&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]"
                          : "[&_svg]:text-[#9747FF]! bg-[#E7DDFF] hover:bg-[#E7DDFF]",
                      )}>
                      {file.isFolder ? <IconFolder /> : <FileTypeIcon name={file.name} />}
                    </Button>
                    <span className="text-[#08091B] truncate max-w-full" title={file.name}>
                      {file.name}
                    </span>
                  </div>

                  <div className="text-[#08091B]">{!file.isFolder && dayjs().to(file.uploadDate)}</div>
                  <div className="flex gap-2 items-center">
                    {file.isIngested !== null ? (
                      <Tooltip>
                        <TooltipTrigger className="[&_svg]:size-5">
                          {file.isIngested ? (
                            <IconCircleCheckFilled />
                          ) : (
                            <IconRefresh className="animate-spin direction-reverse" />
                          )}
                        </TooltipTrigger>
                        <TooltipContent>
                          {file.isIngested ? "File successfully indexed" : "Currently indexing file"}
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <span className="size-5 px-2.5" />
                    )}
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-[#828282] size-5 px-2"
                          onClick={(e) => e.stopPropagation()}>
                          <IconDots className="size-5" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="flex flex-col w-40 p-1 rounded-xl">
                        {!file.isFolder && (
                          <Button
                            className="justify-start gap-4 p-2 rounded-xl"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDownload(file)
                            }}>
                            <IconDownload />
                            Download
                          </Button>
                        )}
                        <Button
                          className="justify-start p-2 gap-4 rounded-xl text-red-600 hover:text-red-600"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(file.path)
                          }}>
                          <IconTrash />
                          Delete
                        </Button>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              ))}
          </div>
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
            <Button size="icon" variant="ghost" className="size-8 hover:text-primary ml-2">
              <IconTrash />
            </Button>
            <Button size="icon" variant="ghost" className="size-8 hover:text-primary">
              <IconDownload />
            </Button>
          </div>
        )}
      </main>
      <UploadProgress
        fileProgress={uploadProgress}
        resetUploadProgress={resetFileProgress}
        handleDelete={handleDelete}
      />
    </div>
  )
}

function NewFolderDialog({ createFolder }: { createFolder: (name: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const { mutate, isPending } = useMutation({
    mutationFn: createFolder,
    onSuccess: () => setOpen(false),
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-12 p-2 [&_svg]:size-6 w-full justify-start">
          <IconFolder />
          New Folder
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>New Folder</DialogTitle>
        </DialogHeader>

        <form
          id="create-folder"
          className="px-4 mb-2"
          onSubmit={async (e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            const folderName = formData.get("name").toString()
            if (folderName) {
              mutate(folderName)
            }
          }}>
          <div className="grid gap-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" className="rounded-lg" name="name" minLength={1} placeholder="Enter folder name" />
          </div>
        </form>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <Button variant="primary" form="create-folder" disabled={isPending}>
            {isPending && <IconLoader2 className="animate-spin" />}
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Breadcrumbs({ path, setPath }: { path: string[]; setPath: (path: string[]) => void }) {
  return (
    <div className="flex items-center gap-2 text-xl font-semibold text-[#333333] capitalize">
      <Button variant="ghost" size="icon" className="size-9 cursor-pointer" onClick={() => setPath([path.at(0)])}>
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
