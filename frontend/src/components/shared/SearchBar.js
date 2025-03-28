"use client"

import Image from "next/image"
import { ArrowUpIcon } from "lucide-react"

import { AttachmentOptionsDropdown } from "@/components/chat/AttachmentOptionsDropdown"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

function SearchBar({
  message,
  placeholder,
  setMessage,
  onSubmit,
  isUploading,
  addAttachments,
  onSearchKnowledge,
  onGenerateDocument,
}) {
  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit(e)
  }

  return (
    <div className="relative w-full bg-indigo-50 border-2 border-white rounded-xl shadow-[inset_10px_10px_30px_0px_rgba(212,229,255,0.40)]">
      <form onSubmit={handleSubmit} className="w-full flex flex-col">
        {/* Buttons at the top left */}
        <div className="flex gap-1 px-4 pt-3 pb-2">
          <AttachmentOptionsDropdown addAttachments={addAttachments} />

          <div className="h-5 w-[1px] bg-gray-200 my-auto" />

          <Button
            variant="default"
            size="sm"
            className="bg-transparent text-black font-semibold hover:bg-white"
            onClick={onSearchKnowledge}>
            <Image src="/knowledge-base-blue.svg" alt="Search Knowledge" width={16} height={16} className="mr-2" />
            Search
          </Button>

          <div className="h-5 w-[1px] bg-gray-200 my-auto" />

          <Button
            variant="default"
            size="sm"
            className="bg-transparent text-black font-semibold hover:bg-white"
            onClick={onGenerateDocument}>
            <Image src="/ai.svg" alt="Generate Document" width={16} height={16} className="mr-2" />
            Generate
          </Button>
        </div>

        <div className="relative px-4 pb-3">
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={placeholder}
            className="min-h-[40px] h-[50px] w-full px-4 py-3 rounded-full text-base resize-none placeholder:text-neutral-700 placeholder:text-base focus-visible:ring-2 focus-visible:ring-offset-0 focus-visible:ring-blue-500"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                onSubmit(e)
              }
            }}
          />

          <Button
            variant="ghost"
            type="submit"
            size="icon"
            disabled={isUploading || !message}
            className="hover:bg-transparent absolute right-6 top-0 my-1.5 disabled:cursor-default">
            <ArrowUpIcon />
          </Button>
        </div>
      </form>
    </div>
  )
}

export default SearchBar
