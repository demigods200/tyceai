import { useState } from "react"
import { convertFileToFormat } from "@/services/allServices"
import { IconLoader2 } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { Button } from "../ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { ScrollArea } from "../ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs"

export default function OfficeFilePreview({ url, setUrl }: { url: string; setUrl: (url?: string) => void }) {
  const [activeTab, setActiveTab] = useState<"markdown" | "html">("markdown")

  const {
    data: markdownContent,
    isLoading: isLoadingMarkdown,
    error: markdownError,
  } = useQuery({
    queryKey: ["preview-markdown", url],
    queryFn: () => convertFileToFormat(url, "markdown"),
    enabled: Boolean(url) && activeTab === "markdown",
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })

  const {
    data: htmlContent,
    isLoading: isLoadingHtml,
    error: htmlError,
  } = useQuery({
    queryKey: ["preview-html", url],
    queryFn: () => convertFileToFormat(url, "html"),
    enabled: Boolean(url) && activeTab === "html",
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })

  if (!url) {
    return null
  }

  const fileName = url.split("/").at(-1) || "file"
  const isLoading = (activeTab === "markdown" && isLoadingMarkdown) || (activeTab === "html" && isLoadingHtml)
  const error = activeTab === "markdown" ? markdownError : htmlError

  return (
    <Dialog open={Boolean(url)} onOpenChange={() => setUrl()}>
      <DialogContent
        className="max-w-[90vw] max-h-[90vh] w-full h-full grid grid-rows-[auto_auto_1fr_auto] gap-0"
        aria-describedby={`file preview of ${url}`}>
        <DialogHeader className="flex-shrink-0">
          <DialogTitle>{fileName}</DialogTitle>
        </DialogHeader>

        <div className="flex-shrink-0 px-6">
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "markdown" | "html")}>
            <TabsList>
              <TabsTrigger value="markdown">Markdown</TabsTrigger>
              <TabsTrigger value="html">HTML</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <ScrollArea className="min-h-0 p-4">
          {isLoading ? (
            <div className="flex items-center justify-center min-h-[200px] gap-2">
              <IconLoader2 className="animate-spin" />
              <span>Converting file to {activeTab}...</span>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center min-h-[200px] text-red-600">
              <p>Failed to load file preview: {error.message}</p>
            </div>
          ) : activeTab === "markdown" && markdownContent ? (
            <div className="max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                className="prose max-w-none text-black prose-headings:text-black prose-strong:text-black prose-em:text-black prose-li:marker:text-black prose-a:text-blue-600 hover:prose-a:text-blue-800">
                {markdownContent}
              </ReactMarkdown>
            </div>
          ) : activeTab === "html" && htmlContent ? (
            <div
              className="max-w-none prose prose-headings:text-black prose-strong:text-black prose-em:text-black prose-li:marker:text-black prose-a:text-blue-600 hover:prose-a:text-blue-800"
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />
          ) : (
            <div className="flex items-center justify-center min-h-[200px] text-gray-500">
              <p>No content available</p>
            </div>
          )}
        </ScrollArea>

        <DialogFooter className="flex-shrink-0">
          <DialogClose asChild>
            <Button>Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
