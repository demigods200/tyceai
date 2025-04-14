"use client"

import { Fragment, useState } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { useFileManager } from "@/hooks/use-file-manager"
import useGoogleToken from "@/hooks/use-google-token"
import { deleteFileFromKnowledgeBase, S3FolderExtensions, uploadToKnowledgeBase } from "@/services/s3Service"
import {
  IconBrandGoogleDrive,
  IconCaretDownFilled,
  IconCaretUpDownFilled,
  IconChevronDown,
  IconChevronsRight,
  IconCloud,
  IconDots,
  IconDownload,
  IconFile,
  IconFolder,
  IconHome,
  IconPlus,
  IconSearch,
  IconSortDescending,
  IconTrash,
} from "@tabler/icons-react"
import { createPortal } from "react-dom"
import { useDropzone } from "react-dropzone"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import dayjs from "@/lib/dayjs"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"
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
import UploadProgress from "./upload-progress"

const GoogleDrivePicker = dynamic(() => import("@/components/file-manager/GoogleDrivePicker"), { ssr: false })

export default function FileManager() {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [showGoogleDrive, setShowGoogleDrive] = useState(false)
  const [currentPath, setCurrentPath] = useState(["documents"])
  const token = useGoogleToken()
  const { files, createFolder, uploadProgress, handleFileUpload, handleDelete, handleDownload, isLoading } =
    useFileManager({
      path: currentPath,
      onUploadFile: uploadToKnowledgeBase,
      preProcessFile: undefined,
      onDeleteFile: deleteFileFromKnowledgeBase,
    })
  const router = useRouter()

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    noClick: true,
    onDrop(files) {
      handleFileUpload(files, currentPath)
    },
  })

  return (
    <div className="min-h-screen p-6">
      {/* Top Navigation Bar */}
      <header className="px-6 py-4 flex items-center justify-between">
        <Breadcrumbs path={currentPath} setPath={setCurrentPath} />
        <div className="flex items-center gap-3">
          <Button size="icon" variant="outline">
            <IconSearch />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="px-2 gap-1">
                Upload
                <IconCaretDownFilled />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="max-h-min w-64 p-0 rounded-lg" align="end">
              <Button variant="ghost" className="h-12 [&_svg]:size-5 w-full justify-start">
                <IconFolder />
                Upload Folder
              </Button>
              <Button variant="ghost" className="h-12 [&_svg]:size-5 w-full justify-start relative">
                <input
                  type="file"
                  className="absolute inset-0 opacity-0"
                  onChange={(e) => handleFileUpload(e.target.files, currentPath)}
                  multiple
                  accept={S3FolderExtensions[currentPath.at(0)]?.map((ext) => `.${ext}`).join(",")}
                />
                <IconFile />
                Upload Document
              </Button>
              <Button
                variant="ghost"
                className="h-12 [&_svg]:size-5 w-full justify-start"
                onClick={() => {
                  if (token) {
                    setShowGoogleDrive(true)
                  } else {
                    window.location.assign("/drive?next=" + window.location.toString())
                  }
                }}>
                <IconBrandGoogleDrive />
                {token ? "Google Drive" : "Connect to Google Drive"}{" "}
              </Button>
              <Button variant="ghost" className="h-12 [&_svg]:size-5 w-full justify-start" disabled>
                <IconCloud />
                Connect to external source
              </Button>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="primary">
                <IconPlus />
                New
              </Button>
            </PopoverTrigger>
            <PopoverContent className="max-h-min w-48 p-0 rounded-lg" align="end">
              <NewFolderDialog createFolder={createFolder} />
              <Button variant="ghost" className="h-12 [&_svg]:size-5 w-full justify-start">
                <IconFile />
                New Document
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

      {/* Document List Section */}
      <main className="px-6 py-4">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-medium text-[#333333] capitalize">{currentPath.at(-1)}</h1>
          <div className="flex items-center gap-3">
            <Button variant="outline" className="flex items-center gap-1 text-[#4f4f4f]">
              Updated
              <IconChevronDown className="h-4 w-4 ml-1" />
            </Button>
            <Button variant="outline" className="flex items-center gap-1 text-[#4f4f4f]">
              Type
              <IconChevronDown className="h-4 w-4 ml-1" />
            </Button>
            <Button variant="ghost" size="icon" className="text-[#4f4f4f]">
              <IconSortDescending className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Document Table */}
        <div {...getRootProps({ className: "relative rounded-lg bg-white py-4 px-6 border border-zinc-200" })}>
          <input {...getInputProps()} />
          {isDragActive && (
            <div className="absolute inset-0 bg-[#EAF2FF] bg-opacity-80 backdrop-blur-xs border border-dashed border-[#0061FD] flex items-center justify-center text-[#0061FD] rounded-lg">
              Drop files here
            </div>
          )}
          {/* Table Header */}
          <div className="grid grid-cols-[auto_1.5fr_1fr_auto] gap-6 items-center p-2 border-b border-neutral-200">
            <div className="place-items-center w-10">
              <Checkbox
                className="block"
                checked={
                  (files.length > 0 && files.length === selectedFiles.length) ||
                  (selectedFiles.length > 0 ? "indeterminate" : false)
                }
                onCheckedChange={(checked) => {
                  console.log({ checked })
                  if (!checked) {
                    setSelectedFiles([])
                  } else {
                    setSelectedFiles(files.map((file) => file.path))
                  }
                }}
              />
            </div>
            <div className="text-[#4f4f4f] font-medium flex items-center gap-2">
              Name <IconCaretUpDownFilled size={16} />
            </div>
            <div className="text-[#4f4f4f] font-medium flex items-center gap-2">
              Last Update <IconCaretUpDownFilled size={16} />
            </div>
            <div className="w-10"></div>
          </div>

          {isLoading &&
            new Array(7).fill(null).map((_, idx) => (
              <div
                key={idx}
                className={cn("grid grid-cols-[auto_1.5fr_1fr_auto] gap-6 items-center py-3 px-2 hover:bg-[#f2f2f2]")}>
                <div className="place-items-center w-10">
                  <Checkbox className="block" checked={false} />
                </div>
                <div className="place-items-center flex align-center gap-6">
                  <Skeleton className="size-10 rounded-md bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                </div>
                <div className="text-[#828282]">
                  <Skeleton className="h-5 w-1/4 bg-neutral-300 select-none" />
                </div>
                <div>
                  <Button variant="ghost" size="icon" className="text-[#828282]">
                    <IconDots className="h-5 w-5" />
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
                  "grid grid-cols-[auto_1.5fr_1fr_auto] gap-6 items-center py-3 px-2 hover:bg-[#f2f2f2]",
                  selectedFiles.includes(file.name) && "bg-[#f2f2f2]",
                )}
                onDoubleClick={(e) => {
                  e.preventDefault()
                  if (file.isFolder) {
                    setSelectedFiles([])
                    setCurrentPath(currentPath.concat([file.name]))
                  } else {
                    const fileExtension = file.name.split(".").pop()?.toLowerCase()
                    if (fileExtension === TyceFile.Document) {
                      const params = new URLSearchParams()
                      params.set("documentUrl", file.path)
                      params.set("mode", "editor")
                      router.push(`/chat?${params.toString()}`)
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
                <div className="place-items-center w-10">
                  <Checkbox
                    className="block"
                    checked={selectedFiles.includes(file.name)}
                    onCheckedChange={(checked) => {
                      if (checked && selectedFiles.includes(file.name)) {
                        setSelectedFiles((oldFiles) => oldFiles.concat([file.name]))
                      } else {
                        setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.name))
                      }
                    }}
                  />
                </div>
                <div className="place-items-center flex align-center gap-6">
                  <Button
                    size="icon"
                    variant="secondary"
                    className="rounded-md [&_svg]:size-5 [&_svg]:text-neutral-500">
                    {file.isFolder ? <IconFolder /> : <IconFile />}
                  </Button>
                  <span className="text-[#333333]">{file.name}</span>
                </div>
                <div className="text-[#828282]">{dayjs().to(file.uploadDate)}</div>
                <div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-[#828282]"
                        onClick={(e) => e.stopPropagation()}>
                        <IconDots className="h-5 w-5" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="flex flex-col w-40 p-0 rounded-xl">
                      {!file.isFolder && (
                        <Button
                          className="justify-start gap-4 rounded-b-xl"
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
                        className="justify-start gap-4 rounded-t-xl text-red-600 hover:text-red-600"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete(file)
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
      </main>
      <UploadProgress fileProgress={uploadProgress} />
    </div>
  )
}

function NewFolderDialog({ createFolder }: { createFolder: (name: string) => Promise<void> }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-12 [&_svg]:size-5 w-full justify-start">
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
          onSubmit={(e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            const folderName = formData.get("name").toString()
            if (folderName) {
              createFolder(folderName)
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
          <Button variant="primary" form="create-folder">
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Breadcrumbs({ path, setPath }: { path: string[]; setPath: (path: string[]) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="icon" className="size-8" onClick={() => setPath([path.at(0)])}>
        <IconHome style={{ width: 24, height: 24 }} />
      </Button>
      {path.slice(1).map((part, idx) => (
        <Fragment key={part}>
          <IconChevronsRight className="size-4 text-[#828282]" />
          <Button variant="ghost" size="sm" onClick={() => setPath(path.slice(0, idx + 2))}>
            {part}
          </Button>
        </Fragment>
      ))}
    </div>
  )
}
