"use client"

import { Portal } from "@radix-ui/react-portal"
import { ChevronUpIcon, XIcon } from "lucide-react"

import CircleProgress from "@/components/shared/CircleProgress"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

export default function UploadProgress({ uploadProgress, onReset }) {
  if (Object.keys(uploadProgress).length === 0) return null

  const uploadingCount = Object.values(uploadProgress).filter((percent) => percent !== 100).length
  const uploadedCount = Object.values(uploadProgress).length - uploadingCount

  return (
    <Portal>
      <Collapsible
        style={{
          boxShadow:
            "0px 4px 24px -1px rgba(0, 0, 0, 0.10), 8px 8px 44px 0px rgba(255, 255, 255, 0.15) inset, 20px 24px 64px 0px rgba(182, 199, 213, 0.20) inset",
        }}
        className="fixed bottom-0 right-0 mx-24 w-96 bg-white px-4 py-2 rounded-t-2xl shadow backdrop-blur-sm select-none cursor-default border-2 border-white">
        <div className="flex items-center">
          <h3 className="flex-1">
            {uploadingCount > 0 ? `Uploading ${uploadingCount} files` : `Uploaded ${uploadedCount} files`}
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
            onClick={onReset}>
            <XIcon />
          </Button>
        </div>

        <CollapsibleContent>
          <div className="h-px bg-neutral-200 my-2" />
          {Object.entries(uploadProgress).map(([file, progress]) => (
            <div key={file} className="flex items-center py-1 mt-2">
              {file.split("/").at(-1)}
              <CircleProgress
                className="ml-auto"
                strokeWidth={40}
                bgColor="#EDEDED"
                progressColor="blue"
                progress={progress}
                size={20}
              />
            </div>
          ))}
        </CollapsibleContent>
      </Collapsible>
    </Portal>
  )
}
