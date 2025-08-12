import { useEffect, useState } from "react"
import useAttachments from "@/hooks/use-attachment"
import { useChat } from "@/hooks/use-chat"
import { useEditorStore } from "@/hooks/use-editor-store"
import useGoogleToken from "@/hooks/use-google-token"
import usePendingAttachmentsStore from "@/hooks/use-pending-attachments-store"
import { getDocumentMetadata, S3Folder, S3FolderExtensions } from "@/services/allServices"
import { useAttachmentStore } from "@/stores/attachment-store"
import { useTabStore } from "@/stores/tab-store"
import type { UserMessage } from "@/types/chat"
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
  IconPlayerStopFilled,
  IconPlus,
  IconUpload,
} from "@tabler/icons-react"
import { isServer } from "@tanstack/react-query"
import { createPortal } from "react-dom"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"
import TurndownService from "turndown"
// @ts-expect-error types not available
import * as gfmPlugin from "turndown-plugin-gfm"

import GoogleDrivePicker from "@/components/file-manager/google-drive-picker.client"
import KnowledgeBaseSelector from "@/components/file-manager/knowledge-base-selector"
import { getFormattedHTML } from "@/lib/aiEditUtils"
import { DEFAULT_DOCUMENT_PATH } from "@/lib/constants"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"
import IconMessageSparkle from "../icons/IconMessageSparkle"
import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { Toggle } from "../ui/toggle"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip"
import ComposeInput from "./compose/input"

type Attachment = {
  name: string
  status: "uploading" | "completed" | "error"
  original_url: string | null
  processed_urls: string[] | null
}

type Props = {
  placeholder?: string
  isLoading?: boolean
  stopGeneration?: () => void
  sendMessage?: ReturnType<typeof useChat>["sendMessage"]
}

declare global {
  interface Window {
    onSendComposeMessage?: (args: {
      message: string
      // legacy single mode for backwards-compat; prefer modes + driver below
      mode?: "search" | "edit" | "auto"
      // new multi-select modes
      modes?: Array<"search" | "edit">
      driver?: "manual" | "agent"
      attachments: Attachment[]
    }) => Promise<void>
  }
}

const turndownService = new TurndownService()
turndownService.use(gfmPlugin.gfm)

export default function ComposeMessage(props: Props) {
  const [modes, setModes] = useState<Array<"search" | "edit">>([])
  const [isUploading, setIsUploading] = useState(false)
  const [message, setMessage] = useState("")
  const [driver, setDriver] = useState<"manual" | "agent">("manual")
  const token = useGoogleToken()

  const navigate = useNavigate()
  const location = useLocation()
  const pathname = location.pathname
  const [searchParams] = useSearchParams()

  const [picker, setPicker] = useState<"drive" | "knowledge-base" | undefined>(() =>
    searchParams.has("drive") ? "drive" : undefined,
  )

  const { currentTab } = useTabStore((state) => state)
  const { documentPath = DEFAULT_DOCUMENT_PATH } = currentTab ?? {}
  const pageMode = searchParams.get("mode")
  const pendingSources = usePendingAttachmentsStore((state) => state.pendingSources)
  const removePendingSource = usePendingAttachmentsStore((state) => state.removePendingSource)
  const [inlineContext, setInlineContext] = useState<{ documentId: string; context: string }>()
  const [addDocumentContext, setAddDocumentContext] = useState(pageMode === "both")
  const { attachments, setAttachments, initAttachments } = useAttachmentStore((state) => state)
  const { addAttachments } = useAttachments()

  function listener(e: CustomEvent<typeof inlineContext>) {
    setInlineContext(e.detail)
  }

  useEffect(() => {
    setAddDocumentContext(pageMode === "both")
  }, [pageMode])

  useEffect(() => {
    document.addEventListener("inlinecontext", listener as EventListener)

    let timeout = null
    const message = sessionStorage.getItem("message")
    if (message) {
      timeout = setTimeout(() => {
        const storedMessage = JSON.parse(message)
        if (storedMessage.modes) {
          setModes(storedMessage.modes)
        }
        onSend(storedMessage)
        sessionStorage.removeItem("message")
      }, 100)
    }

    return () => {
      if (timeout) {
        clearTimeout(timeout)
      }
      document.removeEventListener("documentcontext", listener as EventListener)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listener])

  useEffect(() => {
    if (pendingSources.length > 0) {
      const sourcesToProcess = structuredClone(pendingSources)
      sourcesToProcess.forEach((source) => removePendingSource(source.id))

      initAttachments(sourcesToProcess.map((source) => source.name))
      sourcesToProcess.forEach(async (source) => {
        try {
          if (attachments.some((att) => att.name === source.name)) {
            console.log(
              `Attachment "${source.name}" already exists or is being processed. Skipping add from SourcePreview.`,
            )
            return
          }

          // Use document ID to download the file instead of file path
          const response = await apiClient
            .post("kb-document/download", {
              json: { document_ids: [source.id] },
            })
            .blob()

          const file = new File([response], source.name, { type: response.type })
          await addAttachments([file])
        } catch (error) {
          console.error(`Failed to download or add source ${source.name} with ID ${source.id}:`, error)
        }
      })
    }
  }, [pendingSources, removePendingSource, addAttachments, attachments])

  const onSend = async (args: {
    message: string
    modes?: Array<"search" | "edit">
    driver?: "manual" | "agent"
    attachments: Attachment[]
  }) => {
    if (props.isLoading) {
      return
    }

    const { documentId, documentPath = DEFAULT_DOCUMENT_PATH } = useTabStore.getState().currentTab ?? {}

    const searchParams = new URLSearchParams(location.search)
    let chatId = searchParams.get("chatId")

    if (!chatId) {
      const chat = await apiClient.post("chat/").json<{ id: string; name: string }>()
      chatId = chat.id
      if (pathname !== "/workspace") {
        sessionStorage.setItem("message", JSON.stringify(args))
        return navigate(`/workspace?chatId=${chat.id}&mode=chat`)
      } else {
        const params = new URLSearchParams(searchParams.toString())
        params.set("chatId", chat.id)
        navigate(pathname + "?" + params.toString(), { replace: true })
      }
    }

    // at this point chatId exists

    const payload: UserMessage = {
      id: crypto.randomUUID(),
      role: "user" as const,
      content: args.message,
      attachments: args.attachments.map(({ original_url }) => original_url!),
      attachments_processed: Object.fromEntries(args.attachments.map((a) => [a.original_url, a.processed_urls || []])),
    }

    payload.document_id = documentId
    payload.document = { virtual_path: documentPath }
    // use latest editor from store
    const { editor } = useEditorStore.getState()
    // only attachment context when tyce file is opened otherwise it will be fetched from s3 on backend
    if (!documentPath || documentPath.endsWith(`.${TyceFile.Document}`)) {
      payload.document_context = getFormattedHTML(editor)
    }

    if (inlineContext) {
      payload.inline_context = inlineContext.context
    }

    props.sendMessage?.(chatId, payload, driver, args.modes || [])
    setMessage("")
    setAttachments([])
    setInlineContext(undefined)
  }

  useEffect(() => {
    window.onSendComposeMessage = onSend
    return () => {
      delete window.onSendComposeMessage
    }
  }, [])

  return (
    <div
      id="compose-message"
      className="relative rounded-xl border border-[#f1f1f1] bg-white shadow-sm py-1 px-0.5 @container">
      <div className="flex flex-row items-center">
        <Popover onOpenChange={(open) => !open && setTimeout(() => setIsUploading(false), 100)}>
          <Tooltip>
            <PopoverTrigger asChild>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5">
                  <IconPlus />
                  <span>Add</span>
                </Button>
              </TooltipTrigger>
            </PopoverTrigger>
            <Portal>
              <TooltipContent side="top">Add</TooltipContent>
            </Portal>
          </Tooltip>
          {isUploading ? (
            <PopoverContent className="p-1 rounded-xl w-max overflow-clip">
              <div className="flex flex-col gap-1 animate-in slide-in-from-right-full">
                <Button
                  variant="ghost"
                  className="p-1.5 rounded-md h-8 justify-start"
                  onClick={async () => {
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
                    accept={S3FolderExtensions[S3Folder.DOCUMENTS]?.map((ext) => `.${ext}`).join(",")}
                    onChange={(e) => addAttachments(Array.from(e.target.files ?? []))}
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
                Documents
              </Button>
              <Button
                variant="ghost"
                className="p-1.5 rounded-md h-8 justify-start"
                onClick={() => setIsUploading(true)}>
                <IconPaperclip />
                Upload
              </Button>
              <Button variant="ghost" className="p-1.5 rounded-md h-8 justify-start" disabled>
                <IconLink />
                Url
              </Button>
            </PopoverContent>
          )}
        </Popover>
        {inlineContext && (
          <div
            className={cn(
              "flex item-center justify-between bg-[#F6F7F8] p-1 mx-1.5 my-1 rounded-lg animate-in fade-in slide-in-from-bottom",
            )}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" className="px-1 h-6">
                  <IconMessageSparkle />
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
        {addDocumentContext && (
          <div
            className={cn(
              "flex item-center justify-between bg-[#F6F7F8] p-1 mx-1.5 my-1 rounded-lg animate-in fade-in slide-in-from-bottom",
            )}>
            <Button variant="ghost" className="px-1 h-6">
              <IconArrowForward />
              {documentPath.split("/").at(-1)}
            </Button>
            <Button
              size="icon"
              variant="secondary"
              className="size-6"
              onClick={() => {
                setAddDocumentContext(false)
              }}>
              <IconCircleXFilled className="text-[#9D9EB2]" />
            </Button>
          </div>
        )}

        {attachments.length > 0 && (
          <div className="flex flex-wrap py-1 gap-2 px-1.5">
            {attachments.map((attachment) => (
              <div
                key={attachment.name}
                className={cn(
                  "flex item-center w-[calc(50%_-_6px)] @md:w-[calc(33%_-_6px)] @xl:w-[calc(25%_-_6px)] justify-between bg-[#F6F7F8] p-1 rounded-lg",
                )}>
                <Button variant="link" className="px-1 h-6 max-w-4/5 justify-start cursor-default pointer-events-none">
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
                  className="size-6 min-w-6 group"
                  data-status={attachment.status}
                  onClick={() => {
                    setAttachments((oldAttch) => oldAttch.filter((attch) => attch.name !== attachment.name))
                  }}>
                  <IconLoader2 className="hidden group-[[data-status=uploading]]:inline-block group-hover:hidden! animate-spin" />
                  <IconCircleXFilled className="hidden group-[[data-status=completed]]:inline-block group-hover:inline text-[#9D9EB2]" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ComposeInput
        value={message}
        onValueChange={setMessage}
        placeholder={props.placeholder}
        onKeyDown={(e) => {
          if (!e.isTrusted) {
            return
          }
          if (!props.isLoading && !e.shiftKey && e.key === "Enter" && message.trim()) {
            // we are using turndown package to convert tiptap html to markdown and feeding it to LLM
            // tiptap v3 will have markdown support in future then we can remove this
            const markdown = turndownService.turndown(message).trim()
            if (markdown) {
              onSend({
                message: markdown,
                modes,
                driver,
                attachments,
              })
              e.preventDefault()
            }
          }
        }}
      />

      <div className="flex items-center gap-1 py-1 px-1.5">
        <TooltipProvider>
          {/* Agent/Manual selector */}
          <Select
            value={driver}
            onValueChange={(val) => {
              const next = val as "manual" | "agent"
              setDriver(next)
              // in manual mode, ensure only one mode can be selected at a time
              setModes((old) => (next === "manual" ? old.slice(0, 1) : ["search", "edit"]))
            }}>
            <Toggle
              size="sm"
              value="driver"
              aria-label="driver"
              pressed={false}
              className={cn(
                "gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border !ring-transparent !ring-offset-transparent w-[6rem]",
              )}
              asChild>
              <SelectTrigger className="[&>span]:text-start [&>span]:w-full aria-expanded:bg-neutral-100">
                <SelectValue />
              </SelectTrigger>
            </Toggle>
            <SelectContent>
              <SelectItem value="manual">Manual</SelectItem>
              <SelectItem value="agent">Agent</SelectItem>
            </SelectContent>
          </Select>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                id="search-toggle"
                variant="outline"
                className={cn(
                  "gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5",
                  modes.includes("search") &&
                    "bg-neutral-100 text-primary hover:text-primary [&_svg]:text-primary border-primary",
                )}
                onClick={() => {
                  setModes((old) => {
                    if (driver === "manual") {
                      return old.includes("search") ? [] : ["search"]
                    }
                    // agent mode: toggle search on/off
                    return old.includes("search") ? old.filter((m) => m !== "search") : [...old, "search"]
                  })
                  document.getElementById("rich-compose")?.focus()
                }}>
                <IconBook />
                <span>Search</span>
              </Button>
            </TooltipTrigger>
            <Portal>
              <TooltipContent side="top">Search</TooltipContent>
            </Portal>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                id="generate-toggle"
                variant="outline"
                disabled={pathname !== "/workspace" || !documentPath.endsWith("." + TyceFile.Document)}
                className={cn(
                  "gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5",
                  modes.includes("edit") &&
                    documentPath.endsWith(`.${TyceFile.Document}`) &&
                    "bg-neutral-100 text-primary hover:text-primary [&_svg]:text-primary border-primary",
                )}
                onClick={() => {
                  if (!modes.includes("edit")) {
                    setAddDocumentContext(true)
                  }
                  setModes((old) => {
                    if (driver === "manual") {
                      return old.includes("edit") ? [] : ["edit"]
                    }
                    // agent mode: toggle edit on/off
                    return old.includes("edit") ? old.filter((m) => m !== "edit") : [...old, "edit"]
                  })
                  document.getElementById("rich-compose")?.focus()
                }}>
                <IconFileTextSpark />
                <span>Generate</span>
              </Button>
            </TooltipTrigger>
            <Portal>
              <TooltipContent side="top">Generate</TooltipContent>
            </Portal>
          </Tooltip>
        </TooltipProvider>

        <Button
          id="send-button"
          size="icon"
          variant="primary"
          className="group size-8 ml-auto rounded-lg"
          disabled={attachments.some((att) => att.status === "uploading") || (!props.isLoading && !message.trim())}
          onClick={() => {
            if (props.isLoading) {
              props.stopGeneration?.()
            } else {
              const markdown = turndownService.turndown(message).trim()
              if (markdown) {
                onSend({ message: markdown, modes, driver, attachments })
              }
            }
          }}>
          {props.isLoading ? (
            <>
              <IconLoader2 className="animate-spin group-hover:hidden" />
              <IconPlayerStopFilled className="hidden group-hover:block" />
            </>
          ) : (
            <IconArrowUp />
          )}
        </Button>
      </div>
      {picker === "drive" &&
        !isServer &&
        createPortal(
          <GoogleDrivePicker
            title="Select file to attach"
            onClose={() => {
              setPicker(undefined)
              const search = new URLSearchParams(searchParams)
              search.delete("drive")
              navigate(pathname + "?" + search.toString(), { replace: true })
            }}
            token={token}
            onPick={async (googleFiles) => {
              initAttachments(googleFiles.map((file) => file.name))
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
          "drive-dialog",
        )}
      <KnowledgeBaseSelector
        open={picker === "knowledge-base"}
        onOpenChange={(open) => !open && setPicker(undefined)}
        multiple
        onPick={async (selectedFiles) => {
          try {
            // Fetch metadata to get real filenames first (needed for showing proper names while downloading)
            const metadataPromises = selectedFiles.map(async (documentId) => {
              const metadata = await getDocumentMetadata(documentId)
              const filename = metadata.virtual_path.split("/").pop() || `document-${documentId}`
              return { documentId, filename }
            })
            const documentsInfo = await Promise.all(metadataPromises)

            // Show loading state immediately with real filenames
            initAttachments(documentsInfo.map(({ filename }) => filename))

            const filePromises = documentsInfo.map(async ({ documentId, filename }) => {
              const response = await apiClient.post("kb-document/download", {
                json: { document_ids: [documentId] },
              })

              const content = await response.blob()
              return new File([content], filename, { type: content.type })
            })
            const files = await Promise.all(filePromises)

            addAttachments(files)
          } catch (error) {
            console.error("Failed to download documents from knowledge base:", error)
            toast.error("Failed to download documents.")
          }
        }}
      />
    </div>
  )
}
