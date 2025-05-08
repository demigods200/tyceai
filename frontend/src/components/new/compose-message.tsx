"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useChat } from "@/hooks/use-chat"
import { useEditorStore } from "@/hooks/use-editor-store"
import useGoogleToken from "@/hooks/use-google-token"
import usePendingAttachmentsStore from "@/hooks/use-pending-attachments-store"
import { getDownloadUrl } from "@/services/s3Service"
import { UserMessage } from "@/types/chat"
import { Portal } from "@radix-ui/react-tooltip"
import {
  IconArrowForward,
  IconArrowUp,
  IconBook,
  IconBrandGoogleDrive,
  IconCircleXFilled,
  IconFile,
  IconFileText,
  IconFileTextSpark,
  IconFileTypeDocx,
  IconFileTypePdf,
  IconFileTypeTxt,
  IconLink,
  IconLoader2,
  IconPaperclip,
  IconPlus,
  IconQuote,
  IconUpload,
} from "@tabler/icons-react"
import { createPortal } from "react-dom"
import { toast } from "sonner"

import { Textarea } from "@/components/ui/textarea"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"
import { withSuspense } from "../shared/withSuspense"
import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import KnowledgeBaseSelector from "./knowledge-base-selector"

const GoogleDrivePicker = dynamic(() => import("@/components/file-manager/GoogleDrivePicker"), { ssr: false })

type Attachment = {
  name: string
  status: "uploading" | "completed" | "error"
  original_url: string | null
  processed_urls: string[] | null
}

type Props = {
  placeholder?: string
  isLoading: boolean
  sendMessage: ReturnType<typeof useChat>["sendMessage"]
}

export default withSuspense(function ComposeMessage(props: Props) {
  const [mode, setMode] = useState<"search" | "edit" | "auto">()
  const [isUploading, setIsUploading] = useState(false)
  const [message, setMessage] = useState("")
  const [picker, setPicker] = useState<"drive" | "knowledge-base">()
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const token = useGoogleToken()
  const router = useRouter()
  const documentUrl = searchParams.get("documentUrl") ?? "New Document." + TyceFile.Document
  const pageMode = searchParams.get("mode") ?? "both"
  const { JSONContent: editorJSONContent, flatContent: editorFlatContent } = useEditorStore((state) => state)
  const pendingSources = usePendingAttachmentsStore((state) => state.pendingSources)
  const removePendingSource = usePendingAttachmentsStore((state) => state.removePendingSource)
  const [inlineContext, setInlineContext] = useState<{ documentUrl: string; context: string }>()
  const [documentContext, setDocumentContext] = useState(pageMode === "both")
  const textareaRef = useRef<React.ComponentRef<"textarea">>(null)

  function listener(e: CustomEvent<typeof inlineContext>) {
    setInlineContext(e.detail)
  }

  useEffect(() => {
    setDocumentContext(pageMode === "both")
  }, [pageMode])

  const addAttachments = useCallback(
    async (files: File[]) => {
      const newUploadingAttachments = files.map((file) => ({
        name: file.name,
        status: "uploading" as const,
        original_url: null,
        processed_urls: null,
      }))
      setAttachments((old) => old.concat(newUploadingAttachments))

      for (const file of files) {
        const formData = new FormData()
        formData.set("file", file)
        try {
          const response = await apiClient
            .post(`chat/upload`, { body: formData, timeout: 60000 })
            .json<{ file_name: string; original_url: string; processed_urls: string[] }>()
          setAttachments((old) =>
            old.map((oldFile) =>
              oldFile.name == response.file_name
                ? {
                  name: response.file_name,
                  original_url: response.original_url,
                  processed_urls: response.processed_urls,
                  status: "completed",
                }
                : oldFile,
            ),
          )
        } catch (error) {
          let errorMessage = "Failed to upload file"
          if (error && error.response) {
            try {
              const data = await error.response.json()
              if (data.detail) errorMessage = data.detail
            } catch { }
          }
          toast.error(errorMessage)
          setAttachments((old) => old.filter((oldFile) => oldFile.name !== file.name))
        }
      }
    },
    [toast],
  )

  useEffect(() => {
    document.addEventListener("documentcontext", listener)

    let timeout = null
    const message = sessionStorage.getItem("message")
    if (message) {
      timeout = setTimeout(() => {
        onSend(JSON.parse(message))
        sessionStorage.removeItem("message")
      }, 100)
    }

    return () => {
      clearTimeout(timeout)
      document.removeEventListener("documentcontext", listener)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listener])

  useEffect(() => {
    if (pendingSources.length > 0) {
      const sourcesToProcess = structuredClone(pendingSources)
      sourcesToProcess.forEach((source) => removePendingSource(source.path))

      sourcesToProcess.forEach(async (source) => {
        try {
          if (attachments.some((att) => att.name === source.name)) {
            console.log(
              `Attachment "${source.name}" already exists or is being processed. Skipping add from SourcePreview.`,
            )
            return
          }

          const { url: downloadUrl } = await getDownloadUrl(source.path)

          if (!downloadUrl) {
            throw new Error(`Failed to get download URL for ${source.path}`)
          }

          const response = await fetch(downloadUrl)
          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status} fetching from presigned URL for ${source.path}`)
          }
          const blob = await response.blob()
          const fileType = blob.type || "application/octet-stream"
          const file = new File([blob], source.name, { type: fileType })

          await addAttachments([file])
        } catch (error) {
          console.error(
            `Failed to get download URL, fetch, or add source ${source.name} from key ${source.path}:`,
            error,
          )
        }
      })
    }
  }, [pendingSources, removePendingSource, addAttachments, attachments])

  async function onSend(args: { message: string; mode: string; attachments: Attachment[] }) {
    if (props.isLoading) {
      return
    }

    let chatId = searchParams.get("chatId")

    if (!chatId) {
      const chat = await apiClient.post("chat/").json<{ id: string; name: string }>()
      chatId = chat.id
      if (pathname !== "/workspace") {
        sessionStorage.setItem("message", JSON.stringify(args))
        return router.push(`/workspace?chatId=${chat.id}&mode=chat`)
      } else {
        const params = new URLSearchParams(searchParams.toString())
        params.set("chatId", chat.id)
        router.replace(pathname + "?" + params.toString())
      }
    }

    // at this point chatId exists

    const payload: UserMessage = {
      id: crypto.randomUUID(),
      role: "user" as const,
      content: args.message,
      attachments: args.attachments.map(({ original_url }) => original_url),
      attachments_processed: Object.fromEntries(args.attachments.map((a) => [a.original_url, a.processed_urls || []])),
    }

    if (mode === "edit") {
      const formData = new FormData()
      const file = new File([JSON.stringify(editorJSONContent)], documentUrl.split("/").at(-1), {
        type: "application/json",
      })
      formData.set("file", file)
      try {
        const response = await apiClient
          .post(`chat/upload`, { body: formData, timeout: 60000 })
          .json<{ file_name: string; original_url: string; processed_urls: Record<string, string[]> }>()

        payload.edit_file = response.original_url
        const mdUrl = Object.values(response.processed_urls)
          .flat()
          .find((url) => url.endsWith(".md"))
        payload.edit_file_md = mdUrl
        payload.edit_file_flat_structure = editorFlatContent
      } catch (error) {
        console.error("Failed to upload document context for edit mode:", error)
        return
      }
    } else if (documentContext) {
      payload.document_context = editorFlatContent
    }

    if (inlineContext) {
      payload.inline_context = inlineContext.context
    }

    props.sendMessage(chatId, payload, mode)
    setMessage("")
    setAttachments([])
    setInlineContext(null)
  }

  return (
    <div className="relative rounded-xl border border-[#f1f1f1] bg-white shadow-sm py-1 px-0.5 @container">
      {inlineContext && (
        <div
          className={cn(
            "flex item-center justify-between bg-[#F6F7F8] p-1 mx-1.5 my-1 rounded-lg animate-in fade-in slide-in-from-bottom",
          )}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" className="px-1 h-6">
                <IconQuote />
                Quote
              </Button>
            </TooltipTrigger>
            <Portal>
              <TooltipContent className="max-w-xl">
                <div className="ProseMirror" dangerouslySetInnerHTML={{ __html: inlineContext.context }} />
              </TooltipContent>
            </Portal>
          </Tooltip>
          <Button size="icon" variant="secondary" className="size-6" onClick={() => setInlineContext(undefined)}>
            <IconCircleXFilled className="text-[#9D9EB2]" />
          </Button>
        </div>
      )}

      {mode === "edit" && (
        <div
          className={cn(
            "flex item-center justify-between bg-[#F6F7F8] p-1 mx-1.5 my-1 rounded-lg animate-in fade-in slide-in-from-bottom",
          )}>
          <Button variant="ghost" className="px-1 h-6">
            <IconArrowForward />
            {documentUrl.split("/").at(-1)}
          </Button>
          <Button size="icon" variant="secondary" className="size-6" onClick={() => setMode("auto")}>
            <IconCircleXFilled className="text-[#9D9EB2]" />
          </Button>
        </div>
      )}

      {(Boolean(attachments.length) || documentContext) && (
        <div className="flex flex-wrap py-1 gap-2 px-1.5">
          {documentContext && (
            <div
              className={cn(
                "flex item-center w-[calc(50%_-_6px)] @md:w-[calc(33%_-_6px)] @xl:w-[calc(25%_-_6px)] justify-between bg-[#F6F7F8] p-1 rounded-lg",
              )}>
              <Button variant="link" className="px-1 h-6 max-w-11/12 justify-start cursor-default hover:no-underline">
                <IconFile />
                <span className="truncate">{documentUrl.split("/").at(-1)}</span>
              </Button>
              <Button
                size="icon"
                variant="secondary"
                className="size-6 group"
                onClick={() => setDocumentContext(false)}>
                <IconCircleXFilled className="inline text-[#9D9EB2]" />
              </Button>
            </div>
          )}
          {attachments.map((attachment) => (
            <div
              key={attachment.name}
              className={cn(
                "flex item-center w-[calc(50%_-_6px)] @md:w-[calc(33%_-_6px)] @xl:w-[calc(25%_-_6px)] justify-between bg-[#F6F7F8] p-1 rounded-lg",
              )}>
              <Button variant="link" className="px-1 h-6 max-w-11/12 justify-start cursor-default">
                {attachment.name.endsWith(".txt") ? (
                  <IconFileTypeTxt />
                ) : attachment.name.endsWith(".pdf") ? (
                  <IconFileTypePdf />
                ) : attachment.name.endsWith(".docx") ? (
                  <IconFileTypeDocx />
                ) : attachment.name.endsWith(".md") ? (
                  <IconFileText />
                ) : (
                  <IconFile />
                )}
                <span className="truncate">{attachment.name}</span>
              </Button>
              <Button
                size="icon"
                variant="secondary"
                className="size-6 group"
                data-status={attachment.status}
                onClick={() => {
                  setAttachments((oldAttch) => oldAttch.filter((attch) => attch.name !== attachment.name))
                }}>
                <IconLoader2 className="hidden group-[[data-status=uploading]]:inline group-hover:hidden! animate-spin" />
                <IconCircleXFilled className="hidden group-[[data-status=completed]]:inline group-hover:inline text-[#9D9EB2]" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <Textarea
        rows={2}
        ref={textareaRef}
        value={message}
        onChange={(e) => setMessage(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (!props.isLoading && !e.shiftKey && e.key === "Enter" && message.trim()) {
            onSend({ message: message.trim(), mode, attachments })
            e.preventDefault()
          }
        }}
        className="border-none resize-none focus-visible:ring-transparent min-h-min mt-1"
        placeholder={props.placeholder}></Textarea>

      <div className="flex items-center gap-1 py-1 px-1.5">
        <Popover onOpenChange={(open) => !open && setTimeout(() => setIsUploading(false), 100)}>
          <PopoverTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              className="gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5">
              <IconPlus />
              <span>Add</span>
            </Button>
          </PopoverTrigger>
          {isUploading ? (
            <PopoverContent className="p-1 rounded-xl w-max overflow-clip">
              <div className="flex flex-col gap-1 animate-in slide-in-from-right-full">
                <Button
                  variant="ghost"
                  className="p-1.5 rounded-md h-8 justify-start"
                  onClick={() => {
                    if (token) {
                      setPicker("drive")
                    } else {
                      window.location.assign("/drive?next=" + window.location.toString())
                    }
                  }}>
                  <IconBrandGoogleDrive />
                  {token ? "From Google Drive" : "Connect Google Drive"}
                </Button>
                <Button variant="ghost" className="p-1.5 rounded-md h-8 justify-start relative">
                  <input
                    type="file"
                    multiple
                    title=""
                    className="absolute inset-0 opacity-0 cursor-pointer file:cursor-pointer"
                    onChange={(e) => addAttachments(Array.from(e.target.files))}
                  />
                  <IconUpload />
                  From My Computer
                </Button>
                <Button variant="ghost" className="p-1.5 rounded-md h-8 justify-start" disabled>
                  <IconLink />
                  External Source
                </Button>
              </div>
            </PopoverContent>
          ) : (
            <PopoverContent className="p-1 gap-1 rounded-xl flex flex-col w-max">
              <Button
                variant="ghost"
                className="p-1.5 rounded-md h-8 justify-start"
                onClick={() => setPicker("knowledge-base")}>
                <IconBook />
                Knowledge Base
              </Button>
              <Button
                variant="ghost"
                className="p-1.5 rounded-md h-8 justify-start"
                onClick={() => setIsUploading(true)}>
                <IconPaperclip />
                Upload
              </Button>
              <Button variant="ghost" className="p-1.5 rounded-md h-8 justify-start">
                <IconLink />
                Url
              </Button>
            </PopoverContent>
          )}
        </Popover>
        <Button
          size="sm"
          variant="outline"
          className={cn(
            "gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5",
            mode === "search" && "bg-neutral-100 text-primary hover:text-primary [&_svg]:text-primary border-primary",
          )}
          onClick={() => {
            setMode((old) => (old === "search" ? "auto" : "search"))
            textareaRef.current.focus()
          }}>
          <IconBook />
          <span>Search</span>
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pathname !== "/workspace"}
          className={cn(
            "gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5",
            mode === "edit" && "bg-neutral-100 text-primary hover:text-primary [&_svg]:text-primary border-primary",
          )}
          onClick={() => {
            setMode((old) => (old === "edit" ? "auto" : "edit"))
            textareaRef.current.focus()
          }}>
          <IconFileTextSpark />
          <span>Generate</span>
        </Button>

        <Button
          size="icon"
          variant="primary"
          className="size-8 ml-auto rounded-lg"
          disabled={props.isLoading || attachments.some((att) => att.status === "uploading") || !message.trim()}
          onClick={() => onSend({ message, mode, attachments })}>
          {props.isLoading ? <IconLoader2 className="animate-spin" /> : <IconArrowUp />}
        </Button>
      </div>
      {picker === "drive" &&
        createPortal(
          <GoogleDrivePicker
            title="Select file to attach"
            onClose={() => setPicker(undefined)}
            token={token}
            onPick={async (googleFiles) => {
              const files = googleFiles.map(async (file) => {
                const response = await apiClient.post("google/files/download", {
                  json: {
                    file_id: file.id,
                    is_folder: file.type === "folder",
                    path: "",
                    export: file.mimeType.startsWith("application/vnd.google-apps"),
                    mime_type: file.mimeType,
                  },
                })
                if (file.mimeType.startsWith("application/vnd.google-apps")) {
                  file.name += ".docx"
                }
                const content = await response.blob()
                return new File([content], file.name, { type: content.type })
              })
              const processedFiles = await Promise.all(files)
              addAttachments(processedFiles)
            }}
          />,
          document.body,
        )}
      <KnowledgeBaseSelector
        open={picker === "knowledge-base"}
        onOpenChange={(open) => !open && setPicker(undefined)}
        multiple
        onPick={addAttachments}
      />
    </div>
  )
})
