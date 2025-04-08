"use client"

import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { getDownloadUrl, S3Folder } from "@/services/s3Service"
import { Download } from "lucide-react"
import { CloseIcon, ViewIcon } from "metal-icons/24/outline"

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

export default function ProjectCard({ filePath, title }) {
  const [isPdfOpen, setIsPdfOpen] = useState(false)
  const [pdfUrl, setPdfUrl] = useState("")
  const { toast } = useToast()

  const cleanPath = filePath.replace(`${S3Folder.KNOWLEDGE_BASE_UPLOADS}/`, "")
  const isPdf = cleanPath.toLowerCase().endsWith(".pdf")

  const handleViewPdf = async () => {
    try {
      const { url } = await getDownloadUrl(filePath, true)
      setPdfUrl(url)
      setIsPdfOpen(true)
    } catch (error) {
      console.error("Error fetching PDF:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load PDF. Please try again later.",
      })
    }
  }

  const handleDownload = async () => {
    try {
      const { url } = await getDownloadUrl(filePath, false)
      window.open(url, "_blank")
    } catch (error) {
      console.error("Error downloading file:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to download file. Please try again later.",
      })
    }
  }

  return (
    <>
      <Card className="shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur-sm min-w-[280px] max-w-[400px] w-full">
        <CardHeader>
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 leading-tight inline-block border-b border-gray-200 pb-4 min-h-[3rem] flex items-center">
            {cleanPath}
          </h3>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <p className="text-sm text-zinc-600 line-clamp-2">{title}</p>
            <div className="flex justify-end gap-2">
              {isPdf && (
                <button
                  onClick={handleViewPdf}
                  className="w-8 h-8 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] border-2 border-blue-600 flex items-center justify-center hover:bg-blue-50 transition-colors"
                  aria-label="View PDF">
                  <ViewIcon className="w-5 h-5 text-blue-600" />
                </button>
              )}
              <button
                onClick={handleDownload}
                className="w-8 h-8 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] border-2 border-blue-600 flex items-center justify-center hover:bg-blue-50 transition-colors"
                aria-label="Download file">
                <Download className="w-5 h-5 text-blue-600" />
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={isPdfOpen}
        onOpenChange={(open) => {
          setIsPdfOpen(open)
          if (!open) setPdfUrl("") // Clear the URL when closing
        }}>
        <DialogContent className="max-w-5xl h-[92vh] flex flex-col">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold">{cleanPath}</DialogTitle>
            <button
              onClick={() => setIsPdfOpen(false)}
              className="rounded-full p-1.5 hover:bg-blue-50 transition-colors"
              aria-label="Close dialog">
              <CloseIcon className="w-5 h-5 text-blue-600" />
            </button>
          </div>
          {pdfUrl && (
            <div className="flex-1 min-h-0">
              <iframe src={`${pdfUrl}#view=FitH`} className="w-full h-full" title={`PDF viewer for ${cleanPath}`} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
