import { useState } from "react"
import Image from "next/image"
import { FileJson } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export function AttachmentOptionsDropdown({ onCurrentFileClick, onKnowledgeBaseClick, onLocalFileClick }) {
  const [isOpen, setIsOpen] = useState(false)

  const handleCurrentFileClick = () => {
    onCurrentFileClick()
    setIsOpen(false)
  }

  const handleKnowledgeBaseClick = () => {
    onKnowledgeBaseClick()
    setIsOpen(false)
  }

  const handleLocalFileClick = () => {
    onLocalFileClick()
    setIsOpen(false)
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="default" size="sm" className="bg-transparent text-black font-semibold hover:bg-white">
          <span className="text-blue-500">@</span>
          Add
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-2" align="start">
        <div className="flex flex-col gap-1">
          <Button variant="ghost" className="w-full justify-start gap-2 px-2" onClick={handleCurrentFileClick}>
            <FileJson className="h-4 w-4 text-blue-500" />
            Current File
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-2 px-2" onClick={handleKnowledgeBaseClick}>
            <Image src="/knowledge-base-blue.svg" alt="Knowledge Base" width={16} height={16} />
            Knowledge Base
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-2 px-2" onClick={handleLocalFileClick}>
            <Image src="/attachment.svg" alt="Local File" width={16} height={16} />
            Local File
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
