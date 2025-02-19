"use client"

import { Fragment, useState } from "react"
import { useFileManager } from "@/hooks/use-file-manager"

import "@radix-ui/react-dropdown-menu"

import { S3FolderExtensions } from "@/services/s3Service"
import { Portal } from "@radix-ui/react-portal"
import {
  ChevronUpIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  MoreHorizontal,
  MoveIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "lucide-react"
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon } from "metal-icons/24/outline"
import { useDropzone } from "react-dropzone"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { formatFileSize } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../ui/breadcrumb"
import { Card } from "../ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Skeleton } from "../ui/skeleton"
import CircleProgress from "./CircleProgress"

const ITEMS_TO_SHOW = 3

export default function FileManager({ baseFolder, onUploadFile, onDeleteFile, onFileSelect }) {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [currentPath, setCurrentPath] = useState([])
  const {
    files,
    rootFolders,
    resetFileProgress,
    createFolder,
    uploadProgress,
    handleFileUpload,
    handleDelete,
    handleDownload,
    isLoading,
  } = useFileManager(baseFolder, {
    path: currentPath,
    onUploadFile,
    onDeleteFile,
  })

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    noClick: true,
    onDrop(files) {
      handleFileUpload(files, currentPath)
    },
  })
  const uploadingCount = Object.values(uploadProgress).filter((percent) => percent !== 100).length
  const uploadedCount = Object.values(uploadProgress).length - uploadingCount

  return (
    <div className="flex gap-4 select-none cursor-default h-full">
      <div
        className="w-64 border-2 border-white rounded-xl bg-white"
        style={{
          boxShadow: "var(--glass-shadow)",
        }}>
        <div className="p-4">
          <Popover>
            <PopoverTrigger asChild>
              <Button className="w-full mb-4 justify-start gap-2" variant="primary-outline" size="sm">
                <PlusIcon />
                New
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-56">
              <div className="flex flex-col">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button className="w-full justify-start gap-4" variant="ghost">
                      <FolderIcon />
                      New Folder
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create Folder</DialogTitle>
                    </DialogHeader>
                    <form
                      id="create-folder"
                      className="px-4 mb-2"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const formData = new FormData(e.target)
                        const folderName = formData.get("name").toString()
                        if (folderName) {
                          createFolder(folderName)
                        }
                      }}>
                      <Input name="name" minLength={1} />
                    </form>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button variant="outline" size="wide">
                          Cancel
                        </Button>
                      </DialogClose>
                      <DialogClose asChild>
                        <Button type="submit" form="create-folder" variant="primary-outline" size="wide">
                          Create
                        </Button>
                      </DialogClose>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Button className="relative w-full justify-start gap-4" variant="ghost">
                  <input
                    type="file"
                    className="absolute inset-0 opacity-0"
                    onChange={(e) => {
                      handleFileUpload(e.target.files, currentPath.join("/"))
                    }}
                    accept={S3FolderExtensions[baseFolder]?.map((ext) => `.${ext}`).join(",")}
                  />
                  <UploadIcon />
                  File Upload
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <Button
            variant="ghost"
            className={cn("h-12 w-full justify-start font-bold", currentPath.length === 0 && "bg-[#EAF2FF]")}
            onClick={() => setCurrentPath([])}>
            All
          </Button>
          <Accordion type="single" collapsible defaultValue="folders">
            <AccordionItem value="folders" className="border-b-0">
              <AccordionTrigger className="border-b font-bold">Folders</AccordionTrigger>
              <AccordionContent>
                <ScrollArea>
                  <div className="space-y-2 mt-2">
                    {rootFolders.map((folder) => (
                      <Button
                        key={folder.name}
                        size="sm"
                        variant="ghost"
                        onClick={() => setCurrentPath([folder.name])}
                        className={cn(
                          "h-12 w-full justify-start [&_svg]:size-6",
                          currentPath[1] === folder && "bg-[#EAF2FF]",
                        )}>
                        <FolderIcon className="size-6" />
                        {folder.name}
                      </Button>
                    ))}
                  </div>
                </ScrollArea>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>

      <div className="flex-1 border-2 border-white rounded-xl bg-white">
        <div className="p-4 space-y-3">
          <div className="flex justify-between items-center">
            <Breadcrumb>
              <BreadcrumbList className="text-xl">
                {currentPath.length === 0 && (
                  <BreadcrumbItem>
                    <BreadcrumbPage>All</BreadcrumbPage>
                  </BreadcrumbItem>
                )}
                {currentPath.length > ITEMS_TO_SHOW && (
                  <DropdownMenu>
                    <DropdownMenuTrigger>
                      <BreadcrumbEllipsis />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      {currentPath.slice(0, -ITEMS_TO_SHOW).map((crumb, idx) => (
                        <DropdownMenuItem
                          key={crumb}
                          onClick={() => setCurrentPath((currentPath) => currentPath.slice(0, idx + 1))}>
                          {crumb}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                {currentPath.slice(-ITEMS_TO_SHOW).map((crumb, idx) =>
                  idx < currentPath.slice(-ITEMS_TO_SHOW).length - 1 ? (
                    <Fragment key={idx}>
                      <BreadcrumbLink
                        onClick={() =>
                          setCurrentPath((currentPath) =>
                            currentPath.slice(0, currentPath.length - ITEMS_TO_SHOW + idx + 1),
                          )
                        }>
                        {crumb}
                      </BreadcrumbLink>
                      <BreadcrumbSeparator />
                    </Fragment>
                  ) : (
                    <BreadcrumbItem key={idx}>
                      <BreadcrumbPage>{crumb}</BreadcrumbPage>
                    </BreadcrumbItem>
                  ),
                )}
              </BreadcrumbList>
            </Breadcrumb>
            <Input type="search" placeholder="Search..." className="w-64 rounded-full" />
          </div>
          {selectedFiles.length > 0 ? (
            <Card className="flex items-center rounded-2xl h-12">
              <Button size="icon" variant="ghost" className="m-1 ml-2 h-8 w-8" onClick={() => setSelectedFiles([])}>
                <XIcon />
              </Button>
              <p className="text-sm font-bold pl-2 pr-4">{selectedFiles.length} selected</p>
              <Separator className="h-4" orientation="vertical" />
              <div className="flex items-center px-2">
                <Button size="icon" variant="ghost" className="m-1 h-8 w-8">
                  <DownloadIcon />
                </Button>
                <Button size="icon" variant="ghost" className="m-1 h-8 w-8">
                  <Trash2Icon />
                </Button>
              </div>
            </Card>
          ) : (
            <div className="flex items-center space-x-4 h-12">
              <Popover>
                <PopoverTrigger asChild>
                  <Button className="rounded-2xl pl-4" variant="secondary" size="sm">
                    Type
                    <ChevronDownIcon />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="flex flex-col w-max p-0 rounded-xl">
                  <Button
                    className="justify-start gap-4 rounded-t-xl"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation()
                    }}>
                    Word Document
                  </Button>
                  <Button
                    className="justify-start gap-4"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation()
                    }}>
                    PDF Document
                  </Button>
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <Button className="rounded-2xl pl-4" variant="secondary" size="sm">
                    Modified
                    <ChevronDownIcon />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="flex flex-col w-40 p-0 rounded-xl">
                  <Button
                    className="justify-start gap-4 rounded-t-xl"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation()
                    }}>
                    <ArrowUpIcon />
                    Ascending
                  </Button>
                  <Button
                    className="justify-start gap-4"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation()
                    }}>
                    <ArrowDownIcon />
                    Descending
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
          )}

          <div className="rounded-lg">
            <div className="grid grid-cols-[1fr,160px,110px,40px] text-sm py-4 text-neutral-600 border-b">
              <div>Name</div>
              <div>Upload date</div>
              <div>File size</div>
              <div></div>
            </div>

            {isLoading ? (
              <div className="h-[calc(100dvh-20rem)]">
                <div className="grid grid-cols-[1fr,160px,100px,40px] py-4 px-2 text-sm items-center hover:bg-neutral-100 hover:cursor-pointer border-b">
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                </div>
                <div className="grid grid-cols-[1fr,160px,100px,40px] py-4 px-2 text-sm items-center hover:bg-neutral-100 hover:cursor-pointer border-b">
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                </div>
                <div className="grid grid-cols-[1fr,160px,100px,40px] py-4 px-2 text-sm items-center hover:bg-neutral-100 hover:cursor-pointer border-b">
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                </div>
              </div>
            ) : (
              <ScrollArea {...getRootProps({ className: "h-[calc(100dvh-20rem)]" })}>
                <input {...getInputProps()} />
                {isDragActive && (
                  <div className="absolute inset-0 bg-[#EAF2FF] bg-opacity-80 backdrop-blur-sm border border-dashed border-[#0061FD] flex items-center justify-center text-[#0061FD]">
                    Drop files here
                  </div>
                )}
                {files.map(
                  (file, i) =>
                    file.name && (
                      <div
                        key={i}
                        onDoubleClick={(e) => {
                          e.preventDefault()
                          if (file.isFolder) {
                            setSelectedFiles([])
                            setCurrentPath((currPath) => currPath.concat([file.name]))
                          } else {
                            onFileSelect?.(file)
                          }
                        }}
                        onClick={(e) => {
                          e.preventDefault()
                          if (!e.shiftKey && !e.metaKey) {
                            setSelectedFiles([file.name])
                          }
                          if (e.metaKey) {
                            if (selectedFiles.includes(file.name)) {
                              setSelectedFiles((selectedFiles) => selectedFiles.filter((fl) => fl !== file.name))
                            } else {
                              setSelectedFiles((selectedFiles) => selectedFiles.concat([file.name]))
                            }
                          }
                          if (e.shiftKey) {
                            const lastSelectedFile = selectedFiles.at(-1)
                            if (lastSelectedFile) {
                              const index = files.findIndex((file) => file.name === lastSelectedFile)
                              let fileSlice =
                                index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                              fileSlice = fileSlice.filter((file) => !selectedFiles.includes(file.name))
                              setSelectedFiles((selectedFiles) =>
                                selectedFiles.concat(fileSlice.map((file) => file.name)),
                              )
                            } else {
                              setSelectedFiles([file.name])
                            }
                          }
                        }}
                        className={cn(
                          "grid grid-cols-[1fr,160px,100px,40px] py-4 px-2 text-sm items-center hover:bg-neutral-100 hover:cursor-pointer border-b",
                          selectedFiles.includes(file.name) && "bg-[#EAF2FF]",
                        )}>
                        <div className="flex items-center gap-2 text-ellipsis select-none">
                          {file.isFolder ? (
                            <FolderIcon className="size-6 mr-2" />
                          ) : (
                            <FileIcon className="size-6 mr-2 text-muted-foreground" />
                          )}
                          {file.name}
                        </div>
                        <div>
                          {file.isFolder
                            ? "-"
                            : new Date(file.uploadDate).toLocaleString("en-US", { dateStyle: "medium" })}
                        </div>
                        <div>{file.isFolder ? "-" : formatFileSize(file.size)}</div>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent align="start" className="flex flex-col w-40 p-0 rounded-xl">
                            <Button
                              className="justify-start gap-4 rounded-t-xl"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDelete(file)
                              }}>
                              <Trash2Icon />
                              Delete
                            </Button>

                            <Button
                              className="justify-start gap-4"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDownload(file)
                              }}>
                              <DownloadIcon />
                              Download
                            </Button>

                            <Dialog>
                              <DialogTrigger asChild>
                                <Button
                                  className="justify-start gap-4 rounded-b-xl"
                                  variant="ghost"
                                  onClick={(e) => e.stopPropagation()}>
                                  <MoveIcon />
                                  Move
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="min-w-[50vw]" onClick={(e) => e.stopPropagation()}>
                                <DialogHeader>
                                  <DialogTitle>Move &ldquo;{file.name}&rdquo;</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-2 px-4">
                                  {rootFolders.map((folder) => (
                                    <Button
                                      key={folder.name}
                                      size="sm"
                                      variant="ghost"
                                      className="h-12 w-full justify-start [&_svg]:size-6">
                                      <FolderIcon className="size-6" />
                                      {folder.name}
                                    </Button>
                                  ))}
                                </div>
                                <DialogFooter>
                                  <DialogClose asChild>
                                    <Button variant="outline" size="wide">
                                      Cancel
                                    </Button>
                                  </DialogClose>
                                  <Button variant="primary-outline" size="wide">
                                    Move
                                  </Button>
                                </DialogFooter>
                              </DialogContent>
                            </Dialog>
                          </PopoverContent>
                        </Popover>
                      </div>
                    ),
                )}
              </ScrollArea>
            )}
          </div>
        </div>
      </div>
      {Object.keys(uploadProgress).length > 0 && (
        <Portal>
          <Collapsible
            style={{
              boxShadow:
                "0px 4px 24px -1px rgba(0, 0, 0, 0.10), 8px 8px 44px 0px rgba(255, 255, 255, 0.15) inset, 20px 24px 64px 0px rgba(182, 199, 213, 0.20) inset",
            }}
            className="fixed bottom-0 right-0 mx-24 w-72 bg-white px-4 py-2 rounded-t-2xl shadow backdrop-blur-sm select-none cursor-default">
            <div className="flex items-center">
              <h3 className="flex-1">
                {uploadingCount > 0 ? `Uploading ${uploadingCount} items` : `Uploaded ${uploadedCount} items`}
              </h3>
              <CollapsibleTrigger asChild>
                <Button size="icon" variant="ghost" className="rounded-2xl h-8 w-8 [&[data-state=open]>svg]:rotate-180">
                  <ChevronUpIcon />
                </Button>
              </CollapsibleTrigger>
              <Button
                size="icon"
                variant="ghost"
                className="rounded-2xl h-8 w-8 [&[data-state=open]>svg]:rotate-180"
                onClick={resetFileProgress}>
                <XIcon />
              </Button>
            </div>
            <CollapsibleContent>
              {Object.entries(uploadProgress).map(([file, progress]) => (
                <div key={file} className="flex items-center py-1 mt-2">
                  {file.split("/").at(-1)}
                  <CircleProgress
                    className="ml-auto"
                    strokeWidth={40}
                    bgColor="#EDEDED"
                    progressColor="blue"
                    progress={progress}
                    size={20}></CircleProgress>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        </Portal>
      )}
    </div>
  )
}
