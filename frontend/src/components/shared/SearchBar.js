"use client"

import React from "react"
import Image from "next/image"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

function SearchBar({ message, placeholder, setMessage, onSubmit, isUploading, fileInputRef, onFileChange }) {
  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit(e)
  }

  return (
    <div className="relative w-full">
      <form onSubmit={handleSubmit} className="w-full">
        <input
          id="file-upload"
          type="file"
          className="hidden"
          multiple
          accept=".doc,.docx,.txt,.md"
          onChange={onFileChange}
          ref={fileInputRef}
        />
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={placeholder}
          className="min-h-6 max-h-14 w-full px-6 bg-indigo-50 border-2 border-white rounded-full text-base resize-none shadow-[inset_10px_10px_30px_0px_rgba(212,229,255,0.40)] placeholder:text-neutral-700 placeholder:text-base placeholder:pt-1"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              onSubmit()
            }
          }}
        />
        <div className="absolute right-4 top-1 flex items-center justify-center">
          <Button variant="ghost" size="icon" type="button" onClick={() => fileInputRef.current?.click()}>
            <div className="w-7 h-7 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] flex items-center justify-center">
              <Image src="/attachment.svg" alt="Attach file" width={14} height={14} />
            </div>
          </Button>
          <Button variant="ghost" type="submit" size="icon" disabled={isUploading || !message}>
            <div className="w-7 h-7 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] flex items-center justify-center">
              <Image src="/arrow-up.svg" alt="Send message" width={14} height={14} />
            </div>
          </Button>
        </div>
      </form>
    </div>
  )
}

export default SearchBar
