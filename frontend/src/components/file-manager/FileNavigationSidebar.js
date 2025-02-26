"use client"

import { S3FolderExtensions } from "@/services/s3Service"
import { FolderIcon, PlusIcon, UploadIcon } from "lucide-react"
import { DocumentIcon } from "metal-icons/24/outline"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

export default function FileNavigationSidebar({
  baseFolder,
  currentPath,
  rootFolders,
  onPathChange,
  onCreateFolder,
  onFileUpload,
}) {
  return (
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
                        onCreateFolder(folderName)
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
                  onChange={(e) => onFileUpload(e.target.files, currentPath)}
                  multiple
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
          onClick={() => onPathChange([])}>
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
                      onClick={() => onPathChange([folder.name])}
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
  )
}
