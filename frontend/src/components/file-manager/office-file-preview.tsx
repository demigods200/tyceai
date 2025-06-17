import { IconLoader2 } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { convertFileToMarkdown } from "@/services/s3Service"
import { Button } from "../ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { ScrollArea } from "../ui/scroll-area"

export default function OfficeFilePreview({ url, setUrl }: { url: string; setUrl: (url?: string) => void }) {
  const { data: markdownContent, isLoading, error } = useQuery({
    queryKey: ["preview-markdown", url],
    queryFn: () => convertFileToMarkdown(url),
    enabled: Boolean(url),
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })

  if (!url) {
    return null
  }

  const fileName = url.split("/").at(-1) || "file"

  return (
    <Dialog open={Boolean(url)} onOpenChange={() => setUrl()}>
      <DialogContent
        className="max-w-[90vw] max-h-[90vh] w-full h-full grid grid-rows-[auto_1fr_auto] gap-0"
        aria-describedby={`file preview of ${url}`}>
        <DialogHeader className="flex-shrink-0">
          <DialogTitle>{fileName}</DialogTitle>
        </DialogHeader>

        <ScrollArea className="min-h-0 p-4">
          {isLoading ? (
            <div className="flex items-center justify-center min-h-[200px] gap-2">
              <IconLoader2 className="animate-spin" />
              <span>Opening file to preview...</span>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center min-h-[200px] text-red-600">
              <p>Failed to load file preview: {error.message}</p>
            </div>
          ) : markdownContent ? (
            <div className="max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                className="prose max-w-none text-black prose-headings:text-black prose-strong:text-black prose-em:text-black prose-li:marker:text-black prose-a:text-blue-600 hover:prose-a:text-blue-800"
              >
                {markdownContent}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="flex items-center justify-center min-h-[200px] text-gray-500">
              <p>No content available</p>
            </div>
          )}
        </ScrollArea>

        <DialogFooter>
          <DialogClose asChild>
            <Button>Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
