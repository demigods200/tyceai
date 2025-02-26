"use client"

import { Fragment } from "react"
import { DownloadIcon, FileIcon, FolderIcon, MoreHorizontal, MoveIcon, Trash2Icon, XIcon } from "lucide-react"
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon } from "metal-icons/24/outline"

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { formatFileSize } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"

const ITEMS_TO_SHOW = 3

export default function FileList({
  currentPath,
  files,
  selectedFiles,
  isLoading,
  rootFolders,
  onPathChange,
  onFileSelect,
  onSelectionChange,
  onDelete,
  onDownload,
  dropzoneProps,
}) {
  const { getRootProps, getInputProps, isDragActive } = dropzoneProps

  return (
    <div className="flex-1 border-2 border-white rounded-xl bg-white">
      <div className="p-4 space-y-3">
        {/* Breadcrumb and Search */}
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
                      <DropdownMenuItem key={crumb} onClick={() => onPathChange(currentPath.slice(0, idx + 1))}>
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
                      onClick={() => onPathChange(currentPath.slice(0, currentPath.length - ITEMS_TO_SHOW + idx + 1))}>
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

        {/* Selection Bar or Filter Options */}
        {selectedFiles.length > 0 ? (
          <Card className="flex items-center rounded-2xl h-12">
            <Button size="icon" variant="ghost" className="m-1 ml-2 h-8 w-8" onClick={() => onSelectionChange([])}>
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
                <Button className="justify-start gap-4 rounded-t-xl" variant="ghost">
                  Word Document
                </Button>
                <Button className="justify-start gap-4" variant="ghost">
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
                <Button className="justify-start gap-4 rounded-t-xl" variant="ghost">
                  <ArrowUpIcon />
                  Ascending
                </Button>
                <Button className="justify-start gap-4" variant="ghost">
                  <ArrowDownIcon />
                  Descending
                </Button>
              </PopoverContent>
            </Popover>
          </div>
        )}

        {/* Files List */}
        <div className="rounded-lg">
          <div className="grid grid-cols-[1fr,160px,110px,40px] text-sm py-4 text-neutral-600 border-b">
            <div>Name</div>
            <div>Upload date</div>
            <div>File size</div>
            <div></div>
          </div>

          {isLoading ? (
            <div className="h-[calc(100dvh-20rem)]">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[1fr,160px,100px,40px] py-4 px-2 text-sm items-center hover:bg-neutral-100 hover:cursor-pointer border-b">
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                  <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                </div>
              ))}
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
                          onSelectionChange([])
                          onPathChange(currentPath.concat([file.name]))
                        } else {
                          onFileSelect?.(file)
                        }
                      }}
                      onClick={(e) => {
                        e.preventDefault()
                        if (!e.shiftKey && !e.metaKey) {
                          if (selectedFiles.includes(file.name)) {
                            onSelectionChange(selectedFiles.filter((fl) => fl !== file.name))
                          } else {
                            onSelectionChange([file.name])
                          }
                        }
                        if (e.metaKey) {
                          if (selectedFiles.includes(file.name)) {
                            onSelectionChange(selectedFiles.filter((fl) => fl !== file.name))
                          } else {
                            onSelectionChange(selectedFiles.concat([file.name]))
                          }
                        }
                        if (e.shiftKey) {
                          const lastSelectedFile = selectedFiles.at(-1)
                          if (lastSelectedFile) {
                            const index = files.findIndex((file) => file.name === lastSelectedFile)
                            let fileSlice = index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                            fileSlice = fileSlice.filter((file) => !selectedFiles.includes(file.name))
                            onSelectionChange(selectedFiles.concat(fileSlice.map((file) => file.name)))
                          } else {
                            onSelectionChange([file.name])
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
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="flex flex-col w-40 p-0 rounded-xl">
                          <Button
                            className="justify-start gap-4 rounded-t-xl"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation()
                              onDelete(file)
                            }}>
                            <Trash2Icon />
                            Delete
                          </Button>

                          {!file.isFolder && (
                            <Button
                              className="justify-start gap-4 rounded-b-xl"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation()
                                onDownload(file)
                              }}>
                              <DownloadIcon />
                              Download
                            </Button>
                          )}

                          {/* <Dialog>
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
                          </Dialog> */}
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
  )
}
