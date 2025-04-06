"use client"

import { useState } from "react"
import { getDownloadUrl } from "@/services/s3Service"

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog"

export default function SourcePreview({ children }) {
  const url = children
    .filter((child) => child)
    .at(0)
    .trim()

  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer" asChild>
        <span>{children}</span>
      </DialogTrigger>
      <DialogContent className="max-w-2xl" aria-describedby="Hello">
        <DialogHeader>
          <DialogTitle>{url?.split("/").at(-1)}</DialogTitle>
        </DialogHeader>
        <Preview url={url} />
      </DialogContent>
    </Dialog>
  )
}

function Preview({ url }) {
  const [previewUrl, setPreviewUrl] = useState()

  if (!previewUrl && url) {
    getDownloadUrl(url, true).then(({ url }) => setPreviewUrl(url))
  }

  return <iframe src={`https://docs.google.com/viewer?url=${previewUrl}`} />
}
