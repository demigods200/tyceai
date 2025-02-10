"use client"

import { Fragment, useState } from "react"
import { useFileManager } from "@/hooks/use-file-manager"
import { useKnowledgeBaseFileManager } from "@/hooks/use-knowledge-base-file-manager"
import { S3Folder } from "@/services/uploadService"

import "@radix-ui/react-dropdown-menu"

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
import CircleProgress from "./CircleProgress"

const ITEMS_TO_SHOW = 3

export default function FileManager() {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [currentPath, setCurrentPath] = useState([""])
  const { files, createFolder, uploadProgress, handleFileUpload, handleDelete, handleDownload } =
    useKnowledgeBaseFileManager(currentPath.join("/"), {
      onFileUpload
    })

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    noClick: true,
    onDrop(files) {
      handleFileUpload(files, currentPath.join("/"))
    },
  })

  const folders = [
    { name: "Accounts" },
    { name: "Industries" },
    { name: "Contracts" },
    { name: "Deals" },
    { name: "Presentations" },
    { name: "Legal" },
    { name: "Documents" },
  ]

  return (
    <div className="flex gap-4 select-none cursor-default">
      <div className="w-64 border-2 border-white rounded-xl bg-white">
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
                      <Button type="submit" form="create-folder" variant="primary-outline" size="wide">
                        Create
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Button className="w-full justify-start gap-4" variant="ghost">
                  <UploadIcon />
                  File Upload
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <Button
            variant="ghost"
            className={cn("h-12 w-full justify-start font-bold", currentPath === "" && "bg-[#EAF2FF]")}
            onClick={() => setCurrentPath([""])}>
            All
          </Button>
          <Accordion type="single" collapsible defaultValue="folders">
            <AccordionItem value="folders" className="border-b-0">
              <AccordionTrigger className="border-b font-bold">Folders</AccordionTrigger>
              <AccordionContent>
                <ScrollArea>
                  <div className="space-y-2 mt-2">
                    {folders.map((folder) => (
                      <Button
                        key={folder.name}
                        size="sm"
                        variant="ghost"
                        className={cn(
                          "h-12 w-full justify-start [&_svg]:size-6",
                          currentPath[0] === folder && "bg-[#EAF2FF]",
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
              <BreadcrumbList>
                {currentPath.length > ITEMS_TO_SHOW && (
                  <DropdownMenu>
                    <DropdownMenuTrigger>
                      <BreadcrumbEllipsis />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      {currentPath.slice(0, -ITEMS_TO_SHOW).map((crumb) => (
                        <DropdownMenuItem key={crumb}>{crumb}</DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                {currentPath.slice(-ITEMS_TO_SHOW).map((crumb, idx) =>
                  idx < currentPath.length - 2 ? (
                    <Fragment key={idx}>
                      <BreadcrumbItem>
                        <BreadcrumbLink onClick={() => setCurrentPath((currentPath) => currentPath.slice(0, idx + 2))}>
                          {crumb}
                        </BreadcrumbLink>
                      </BreadcrumbItem>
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
          {selectedFiles.length > 0 && (
            <Card className="flex items-center rounded-2xl">
              <Button
                size="icon"
                variant="ghost"
                className="rounded-2xl m-1 h-8 w-8"
                onClick={() => setSelectedFiles([])}>
                <XIcon />
              </Button>
              <p className="text-sm font-bold pl-2 pr-4">{selectedFiles.length} selected</p>
              <Separator className="h-4" orientation="vertical" />
              <div className="flex items-center px-2">
                <Button size="icon" variant="ghost" className="rounded-2xl m-1 h-8 w-8">
                  <DownloadIcon />
                </Button>
                <Button size="icon" variant="ghost" className="rounded-2xl m-1 h-8 w-8">
                  <Trash2Icon />
                </Button>
              </div>
            </Card>
          )}

          <div className="rounded-lg">
            <div className="grid grid-cols-[1fr,160px,110px,40px] text-sm py-4 text-neutral-600 border-b">
              <div>Name</div>
              <div>Upload date</div>
              <div>File size</div>
              <div></div>
            </div>

            <ScrollArea {...getRootProps({ className: cn(selectedFiles.length > 0 ? "h-96" : "h-[28rem]") })}>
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
                            const fileSlice =
                              index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                            setSelectedFiles((selectedFiles) =>
                              selectedFiles.concat(fileSlice.map((file) => file.name)),
                            )
                          }
                        }
                      }}
                      className={cn(
                        "grid grid-cols-[1fr,160px,100px,40px] py-4 px-2 text-sm items-center hover:bg-muted/50 border-b",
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
                      <div>{new Date(file.uploadDate).toLocaleString("en-US", { dateStyle: "medium" })}</div>
                      <div>{formatFileSize(file.size)}</div>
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
                              handleDelete(file)
                            }}>
                            <Trash2Icon />
                            Delete
                          </Button>

                          <Button
                            className="justify-start gap-4"
                            variant="ghost"
                            onClick={() => {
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
                                {folders.map((folder) => (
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
              <h3 className="flex-1">Uploading {Object.keys(uploadProgress).length} items</h3>
              <CollapsibleTrigger asChild>
                <Button size="icon" variant="ghost" className="rounded-2xl h-8 w-8 [&[data-state=open]>svg]:rotate-180">
                  <ChevronUpIcon />
                </Button>
              </CollapsibleTrigger>
              <Button
                size="icon"
                variant="ghost"
                className="rounded-2xl h-8 w-8 [&[data-state=open]>svg]:rotate-180"
                onClick={() => setSelectedFiles([])}>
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
