"use client"

import { useEffect, useState } from "react"
import { Portal } from "@radix-ui/react-portal"
import { ChevronUpIcon, Loader2, XCircleIcon, XIcon } from "lucide-react"

import CircleProgress from "@/components/shared/CircleProgress"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { apiClient } from "@/lib/http"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion"
import { ScrollArea } from "../ui/scroll-area"

export default function UploadProgress({ uploadProgress, onReset }) {
  const uploadingCount = Object.values(uploadProgress).filter((percent) => percent !== 100).length
  const uploadedCount = Object.values(uploadProgress).length - uploadingCount
  const [importProgress, setImportProgress] = useState([])

  useEffect(() => {
    let lastCalled = 0
    async function repeatOften(timestamp) {
      // 2 seconds delay between polling
      if (timestamp - lastCalled > 2_000) {
        await apiClient.get("google/files/import/progress").then((res) => setImportProgress(res.data))
        lastCalled = timestamp
      }
      cancelToken = requestAnimationFrame(repeatOften)
    }
    let cancelToken = requestAnimationFrame(repeatOften)
    return () => cancelAnimationFrame(cancelToken)
  }, [])

  const hasUploads = Object.keys(uploadProgress).length > 0

  if (!hasUploads && importProgress.length === 0) return null

  return (
    <Portal>
      <Collapsible
        style={{
          boxShadow:
            "0px 4px 24px -1px rgba(0, 0, 0, 0.10), 8px 8px 44px 0px rgba(255, 255, 255, 0.15) inset, 20px 24px 64px 0px rgba(182, 199, 213, 0.20) inset",
        }}
        className="h-1/2 fixed bottom-0 right-0 mx-24 w-96 bg-white pt-2 rounded-t-2xl shadow-sm backdrop-blur-xs select-none cursor-default border-2 border-white data-[state=closed]:translate-y-[92%] transition-transform">
        <div className="flex items-center px-4 pb-2">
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
            onClick={() => {
              apiClient
                .post("google/files/import/progress/clear")
                .then(
                  (response) =>
                    response.data &&
                    setImportProgress((progress) =>
                      progress.filter((prog) => prog.imported_files !== prog.total_files),
                    ),
                )
              onReset()
            }}>
            <XIcon />
          </Button>
        </div>
        <CollapsibleContent forceMount>
          <div className="h-px bg-neutral-200" />
          <Accordion defaultValue={hasUploads ? "upload" : "import"}>
            {importProgress.length > 0 && (
              <AccordionItem value="import">
                <AccordionTrigger className="px-4 h-4 bg-neutral-200 text-sm">Import</AccordionTrigger>
                <AccordionContent>
                  <ScrollArea>
                    {importProgress.map((progress, idx) => {
                      let fileName = progress.file_name
                      return (
                        <div key={idx} className="flex items-center py-1 mt-2 px-4">
                          <span className="overflow-hidden text-ellipsis text-nowrap w-11/12">
                            {fileName}{" "}
                            {progress.total_files > 1 && `(${progress.imported_files}/${progress.total_files})`}
                          </span>
                          {progress.failed_files === progress.total_files ? (
                            <XCircleIcon className="ml-auto" size={20} color="red" />
                          ) : progress.total_files > 1 || progress.total_files === progress.imported_files ? (
                            <CircleProgress
                              className="ml-auto"
                              strokeWidth={40}
                              bgColor="#EDEDED"
                              progressColor="blue"
                              progress={Math.round((progress.imported_files / progress.total_files) * 100)}
                              size={20}
                            />
                          ) : (
                            <Loader2 className="animate-spin ml-auto" size={20} />
                          )}
                        </div>
                      )
                    })}
                  </ScrollArea>
                </AccordionContent>
              </AccordionItem>
            )}
            {hasUploads && (
              <AccordionItem value="upload">
                <AccordionTrigger className="px-4 h-4 bg-neutral-200 text-sm">Upload</AccordionTrigger>
                <AccordionContent>
                  <ScrollArea>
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
                  </ScrollArea>
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        </CollapsibleContent>
      </Collapsible>
    </Portal>
  )
}
