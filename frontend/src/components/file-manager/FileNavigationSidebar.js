"use client"

import { S3Folder } from "@/services/s3Service"
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionTrigger,
} from "@radix-ui/react-accordion"
import { ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Separator } from "../ui/separator"

function FileTree({ files, onFolderSelect }) {
  if (!files) {
    return null
  }

  return (
    <Accordion collapsible>
      {Object.entries(files).map(
        ([key, val]) =>
          key !== "path" && (
            <AccordionItem key={key} value={key} className="border-b-0">
              <AccordionHeader className={cn("flex items-center font-medium text-sm text-nowrap text-ellipsis")}>
                <AccordionTrigger className="flex items-center justify-between transition-all [&[data-state=open]>svg]:rotate-90">
                  <ChevronRight className="h-4 w-4 shrink-0 transition-transform duration-200" />
                </AccordionTrigger>
                <Button
                  variant="ghost"
                  className="flex-1 justify-start"
                  onClick={() => onFolderSelect(val.path.split("/"))}>
                  {key}
                </Button>
              </AccordionHeader>
              <AccordionContent className="text-sm transition-all data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down pl-4">
                {Object.keys(val).length > 1 && <FileTree files={val} onFolderSelect={onFolderSelect} />}
              </AccordionContent>
            </AccordionItem>
          ),
      )}
    </Accordion>
  )
}

export default function FileNavigationSidebar({ folderTree, onPathChange }) {
  return (
    <div
      className="w-64 border-2 border-white rounded-xl bg-white"
      style={{
        boxShadow: "var(--glass-shadow)",
      }}>
      <div className="p-4">
        All Files
        <Separator className="my-4" />
        <Accordion collapsible>
          <AccordionItem value="projects" className="border-b-0">
            <AccordionHeader className={cn("flex items-center font-medium text-sm text-nowrap text-ellipsis")}>
              <AccordionTrigger className="flex items-center justify-between transition-all [&[data-state=open]>svg]:rotate-90">
                <ChevronRight className="h-4 w-4 shrink-0 transition-transform duration-200" />
              </AccordionTrigger>
              <Button
                variant="ghost"
                className="flex-1 justify-start"
                onClick={() => onPathChange([S3Folder.DOCUMENTS])}>
                Projects
              </Button>
            </AccordionHeader>
            <AccordionContent className="text-sm transition-all data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down pl-4">
              <FileTree files={folderTree[S3Folder.DOCUMENTS]} onFolderSelect={onPathChange} />
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="templates" className="border-b-0">
            <AccordionHeader className={cn("flex items-center font-medium text-sm text-nowrap text-ellipsis")}>
              <AccordionTrigger className="flex items-center justify-between transition-all [&[data-state=open]>svg]:rotate-90">
                <ChevronRight className="h-4 w-4 shrink-0 transition-transform duration-200" />
              </AccordionTrigger>
              <Button
                variant="ghost"
                className="flex-1 justify-start"
                onClick={() => onPathChange([S3Folder.TEMPLATES])}>
                Templates
              </Button>
            </AccordionHeader>
            <AccordionContent className="text-sm transition-all data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down pl-4">
              <FileTree files={folderTree[S3Folder.TEMPLATES]} onFolderSelect={onPathChange} />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  )
}
