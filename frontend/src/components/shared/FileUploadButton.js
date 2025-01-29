"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { ALLOWED_FILE_EXTENSIONS } from "@/lib/fileUtils"

export default function FileUploadButton({ onFileUpload, allowedExtensions = ALLOWED_FILE_EXTENSIONS }) {
  const [uploading, setUploading] = useState(false)

  const handleFileChange = async (event) => {
    const files = event.target.files
    if (!files.length) return

    setUploading(true)
    try {
      await onFileUpload(files)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-4">
      <Button disabled={uploading} onClick={() => document.getElementById("file-upload").click()}>
        {uploading ? "Uploading..." : "Upload Files"}
      </Button>
      <input
        id="file-upload"
        type="file"
        multiple
        className="hidden"
        onChange={handleFileChange}
        accept={`.${allowedExtensions.join(",.")}`}
      />
    </div>
  )
}
