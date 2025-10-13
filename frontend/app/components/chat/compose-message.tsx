import { useEffect, useRef, useState } from "react"
import { useEditMessageState } from "@/contexts/edit-message-context"
import useAttachments from "@/hooks/use-attachment"
import { useChat } from "@/hooks/use-chat"
import { useEditorStore } from "@/hooks/use-editor-store"
import useGoogleToken from "@/hooks/use-google-token"
import usePendingAttachmentsStore from "@/hooks/use-pending-attachments-store"
import { getDocument, S3Folder, S3FolderExtensions } from "@/services/allServices"
import { useAttachmentStore } from "@/stores/attachment-store"
import { useTabStore } from "@/stores/workspace-store"
import type { AgentMode, AgentTool, UserMessage } from "@/types/chat"
import { Portal } from "@radix-ui/react-tooltip"
import {
  IconArrowForward,
  IconArrowUp,
  IconBook,
  IconBrandGoogleDrive,
  IconCircleXFilled,
  IconEdit,
  IconFileTextSpark,
  IconLink,
  IconLoader2,
  IconPaperclip,
  IconPlayerStopFilled,
  IconPlus,
  IconUpload,
} from "@tabler/icons-react"
import { isServer } from "@tanstack/react-query"
import DOMPurify from "dompurify"
import ky from "ky"
import { marked } from "marked"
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
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import IconMessageSparkle from "../icons/IconMessageSparkle"
import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip"
import ComposeInput from "./compose/input"
import type { MentionItem } from "./compose/suggestion-list"
import type { UserPromptProps } from "./pydantic-message/types"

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
      tools: AgentTool[]
      mode?: AgentMode
      attachments: Attachment[]
      searchPaths: Array<string>
    }) => Promise<void>
  }
}
const turndownService = new TurndownService()
turndownService.use(gfmPlugin.gfm)
turndownService.addRule("mention", {
  filter: (node) => node.nodeName === "SPAN" && node.classList?.contains("mention"),
  replacement: (_content, node: TurndownService.Node) => {
    const element = node as HTMLElement
    const id = element.getAttribute("data-id") || element.getAttribute("id") || ""
    const label = (element.getAttribute("data-label") || element.textContent || "").trim()
    const fileJson = { document_id: id, filename: label }
    return `[${label}](tyce://mention/${encodeURIComponent(JSON.stringify(fileJson))})`
  },
})

export default function ComposeMessage(props: Props) {
  const [isUploading, setIsUploading] = useState(false)
  const [message, setMessage] = useState("")
  const [mode, setMode] = useState<AgentMode>("manual")
  const [tools, setTools] = useState<AgentTool[]>([])
  const [searchPaths, setSearchPaths] = useState<Array<string>>([])
  const token = useGoogleToken()

  const mentions = useRef<MentionItem[]>([])
  const setMentions = (newMentions: MentionItem[]) => {
    const currentAttachments = useAttachmentStore.getState().attachments
    const removedMentionIds = mentions.current.filter(
      (mention) => !newMentions.some((newMention) => newMention.id === mention.id),
    )

    removedMentionIds.forEach((mentionId) => {
      setAttachments((oldAttch) => oldAttch.filter((attch) => attch.name !== mentionId.label))
      mentions.current = mentions.current.filter((mention) => mention.label !== mentionId.label)
    })

    const addedDocumentIds = newMentions
      .filter((mention) => {
        if (mentions.current.some((m) => m.id === mention.id)) {
          return false
        }
        // Check if attachment already exists using functional form
        if (currentAttachments.some((att) => att.name === mention.label)) {
          return false
        }
        return true
      })
      .map((mention) => {
        mentions.current.push(mention)
        return mention.id
      })

    downloadAndAttachFiles(addedDocumentIds)
  }

  const downloadAndAttachFiles = async (documentIds: string[]) => {
    try {
      // Fetch metadata to get real filenames first (needed for showing proper names while downloading)
      const metadataPromises = documentIds.map((documentId) => getDocument(documentId))
      const documentsInfo = await Promise.all(metadataPromises)

      // Show loading state immediately with real filenames
      initAttachments(documentsInfo.map(({ id, virtualPath }) => virtualPath.split("/").pop() || `document-${id}`))

      const filePromises = documentsInfo.map(async ({ id, url, virtualPath }) => {
        const response = await ky(url)

        const content = await response.blob()
        const filename = virtualPath.split("/").pop() || `document-${id}`
        return new File([content], filename, { type: content.type })
      })
      const files = await Promise.all(filePromises)

      addAttachments(files)
    } catch (error) {
      console.error("Failed to download documents from knowledge base:", error)
    }
  }

  const navigate = useNavigate()
  const location = useLocation()
  const pathname = location.pathname
  const [searchParams] = useSearchParams()

  const [picker, setPicker] = useState<"drive" | "knowledge-base" | "search-path" | undefined>(() =>
    searchParams.has("drive") ? "drive" : undefined,
  )

  const { currentTab } = useTabStore((state) => state)
  const { virtualPath = DEFAULT_DOCUMENT_PATH } = currentTab?.metadata ?? {}
  const pageMode = searchParams.get("mode")
  const pendingSources = usePendingAttachmentsStore((state) => state.pendingSources)
  const removePendingSource = usePendingAttachmentsStore((state) => state.removePendingSource)
  const [inlineContext, setInlineContext] = useState<{ documentId: string; context: string }>()
  const [addDocumentContext, setAddDocumentContext] = useState(pageMode === "both")
  const { attachments, setAttachments, initAttachments } = useAttachmentStore((state) => state)
  const { addAttachments } = useAttachments()

  const { editMessage, setEditMessage } = useEditMessageState()

  function listener(e: CustomEvent<typeof inlineContext>) {
    setInlineContext(e.detail)
  }

  const handleUserPromptPart = (messageProps: UserPromptProps) => {
    if (messageProps) {
      console.log("messageProps", messageProps.content)
      const html = marked(messageProps.content, { async: false })
      setMessage(DOMPurify.sanitize(html))
      setTools(messageProps.toolset_choice || [])
      if (messageProps.search_filters?.length !== 0) {
        setSearchPaths(messageProps.search_filters || [])
      }

      // Set attachments from the message (convert strings to Attachment objects)
      if (messageProps.attachments && messageProps.attachments.length > 0) {
        const attachmentObjects = messageProps.attachments.map((url) => ({
          name: url.split("/").pop() || url,
          url: url,
          status: "completed" as const,
          original_url: url,
          processed_urls: [],
        }))
        setAttachments(attachmentObjects)
      }

      // Set inline context if available
      if (messageProps.inline_context) {
        setInlineContext({
          documentId: messageProps.document_id || "",
          context: messageProps.inline_context,
        })
      }

      // Set document context flag based on whether the original message had it
      setAddDocumentContext(!!messageProps.document_context)
    }
  }

  // Handle edit message state change
  useEffect(() => {
    if (editMessage) {
      handleUserPromptPart(editMessage)
    } else {
      // Clear all states when exiting edit mode
      setMessage("")
      setTools([])
      setSearchPaths([])
      setAttachments([])
      setInlineContext(undefined)
      setAddDocumentContext(pageMode === "both")
    }
  }, [editMessage])

  // Handle page mode changes
  useEffect(() => {
    if (!editMessage) {
      setAddDocumentContext(pageMode === "both")
    }
  }, [pageMode, editMessage])

  useEffect(() => {
    document.addEventListener("inlinecontext", listener as EventListener)

    let timeout = null
    const message = sessionStorage.getItem("message")
    if (message) {
      timeout = setTimeout(() => {
        const storedMessage = JSON.parse(message)
        if (storedMessage.mode) {
          setMode(storedMessage.mode)
        }
        if (storedMessage.tools) {
          setTools(storedMessage.tools)
        }
        if (storedMessage.searchPaths) {
          setSearchPaths(storedMessage.searchPaths)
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
    tools: AgentTool[]
    mode?: AgentMode
    attachments: Attachment[]
    searchPaths: Array<string>
  }) => {
    if (props.isLoading || attachments.some((att) => att.status === "uploading")) {
      return
    }

    const { id: documentId, virtualPath = DEFAULT_DOCUMENT_PATH } = useTabStore.getState().currentTab?.metadata ?? {}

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

    if (addDocumentContext) {
      // use latest editor from store
      payload.document_id = documentId
      payload.document = { virtual_path: virtualPath }

      const { editor } = useEditorStore.getState()
      // only attachment context when tyce file is opened otherwise it will be fetched from s3 on backend
      if (!virtualPath || virtualPath.endsWith(`.${TyceFile.Document}`)) {
        payload.document_context = getFormattedHTML(editor)
      } else {
        // remove edit tool when interacting with non tyce document
        args.tools = args.tools.filter((tool) => tool !== "edit")
      }
    }

    if (inlineContext) {
      payload.inline_context = inlineContext.context
    }

    payload.search_filters = args.searchPaths
    payload.toolset_choice = args.tools

    props.sendMessage?.(chatId, payload, mode, editMessage?.id)
    setMessage("")
    setEditMessage(null)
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
      {editMessage && (
        <div
          className={cn(
            "flex justify-between bg-[#F6F7F8] p-1 mx-1.5 my-1 rounded-lg animate-in fade-in slide-in-from-bottom",
          )}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" className="px-1 h-6">
                <IconEdit />
                Editing message
              </Button>
            </TooltipTrigger>
            <Portal>
              <TooltipContent className="max-w-xl editor-ui">
                <div className="text-sm">
                  <div className="font-medium mb-1">Original message:</div>
                  <div className="text-gray-600">{editMessage?.content}</div>
                </div>
              </TooltipContent>
            </Portal>
          </Tooltip>
          <Button
            size="icon"
            variant="secondary"
            className="size-6"
            onClick={() => {
              setEditMessage(null)
            }}>
            <IconCircleXFilled className="text-[#9D9EB2]" />
          </Button>
        </div>
      )}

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
              <TooltipContent className="max-w-xl editor-ui">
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
            "flex item-center justify-between bg-[#F6F7F8] p-1 mx-1.5 mt-1 rounded-lg animate-in fade-in slide-in-from-bottom",
          )}>
          <Button variant="ghost" className="px-1 h-6">
            <IconArrowForward />
            <span className="max-w-[calc(100cqi_-_24px_-_16px_-_16px_-_12px)] overflow-ellipsis truncate">
              {virtualPath.split("/").at(-1)}
            </span>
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

      {tools.includes("search") && (
        <div
          className={cn(
            "flex item-center justify-between bg-[#F6F7F8] p-1 mx-1.5 mt-1 rounded-lg animate-in fade-in slide-in-from-bottom",
          )}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" className="px-1 h-6">
                <IconBook />
                {searchPaths.length === 1
                  ? `Searching in ${searchPaths[0].split("/").at(-2) || searchPaths[0]}`
                  : `Searching in ${searchPaths.length} folders`}
              </Button>
            </TooltipTrigger>
            <Portal>
              <TooltipContent className="max-w-xs">
                <div className="text-sm">
                  <div className="font-medium mb-1">Search folders:</div>
                  {searchPaths.map((path, index) => (
                    <div key={index} className="text-xs text-gray-600">
                      {path.startsWith("documents/") ? path.slice(10) : path}
                    </div>
                  ))}
                </div>
              </TooltipContent>
            </Portal>
          </Tooltip>

          <Button
            size="icon"
            variant="secondary"
            className="size-6"
            onClick={() => {
              setTools((old) => old.filter((m) => m !== "search"))
              setSearchPaths([])
            }}>
            <IconCircleXFilled className="text-[#9D9EB2]" />
          </Button>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="flex flex-wrap py-1 gap-2 px-1.5 w-full">
          {attachments.map((attachment) => (
            <div
              data-testid="attachment-item"
              key={attachment.name}
              className={cn(
                "flex item-center w-[calc(50%_-_6px)] @md:w-[calc(33%_-_6px)] @xl:w-[calc(25%_-_6px)] justify-between bg-[#F6F7F8] p-1 rounded-lg",
              )}>
              <Button variant="link" className="px-1 h-6 max-w-4/5 justify-start cursor-default pointer-events-none">
                <FileTypeIcon name={attachment.name} />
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

      <ComposeInput
        value={message}
        onValueChange={setMessage}
        placeholder={props.placeholder}
        setMentions={setMentions}
        onKeyDown={(e) => {
          if (!e.isTrusted) {
            return
          }
          if (!props.isLoading && !e.shiftKey && e.key === "Enter" && message.trim()) {
            // we are using turndown package to convert tiptap html to markdown and feeding it to LLM
            // tiptap v3 will have markdown support in future then we can remove this
            const markdown = turndownService.turndown(message).trim()
            if (markdown) {
              onSend({ message: markdown, tools, mode, attachments, searchPaths })
              e.preventDefault()
            }
          }
        }}
      />

      <div className="flex items-center gap-1 py-1 px-1.5">
        <TooltipProvider>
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
                        const supabase = createClient()
                        const session = await supabase.auth.getSession()
                        const domain = new URL(import.meta.env.VITE_API_URL).hostname.split(".").slice(-2).join(".")
                        document.cookie = `token=${session.data.session?.access_token}; SameSite=None; Domain=${domain}; Secure`
                        window.location.assign(
                          `${import.meta.env.VITE_API_URL}/google/?next=${window.location.toString()}`,
                        )
                      }
                    }}>
                    <IconBrandGoogleDrive />
                    {token ? "From Google Drive" : "Connect Google Drive"}
                  </Button>
                  <Button variant="ghost" className="p-1.5 rounded-md h-8 justify-start relative">
                    <input
                      data-testid="upload-from-computer"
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
                  data-testid="upload-from-kb-button-in-compose-message"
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
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex">
                <Button
                  size="sm"
                  id="search-toggle"
                  variant="outline"
                  className={cn(
                    "gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5",
                    tools.includes("search") &&
                      "bg-neutral-100 text-primary hover:text-primary [&_svg]:text-primary border-primary",
                  )}
                  onClick={() => {
                    if (!tools.includes("search")) {
                      setPicker("search-path")
                    } else {
                      if (tools.includes("search")) {
                        setTools((old) => old.filter((m) => m !== "search"))
                      }
                      setSearchPaths([])
                    }
                    document.getElementById("rich-compose")?.focus()
                  }}>
                  <IconBook />
                  <span>Search</span>
                </Button>
              </div>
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
                disabled={pathname !== "/workspace" || !virtualPath.endsWith("." + TyceFile.Document)}
                className={cn(
                  "gap-1 max-h-max py-1.5 px-2 rounded-lg shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] border [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5",
                  tools.includes("edit") &&
                    virtualPath.endsWith(`.${TyceFile.Document}`) &&
                    "bg-neutral-100 text-primary hover:text-primary [&_svg]:text-primary border-primary",
                )}
                onClick={() => {
                  if (!tools.includes("edit")) {
                    setAddDocumentContext(true)
                  }
                  setTools((old) => {
                    if (mode === "manual") {
                      setSearchPaths([])
                      return old.includes("edit") ? [] : ["edit"]
                    }
                    // agent mode: toggle edit on/off
                    return old.includes("edit") ? old.filter((m: AgentTool) => m !== "edit") : [...old, "edit"]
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
                onSend({ message: markdown, tools, mode, attachments, searchPaths })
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
              initAttachments(
                googleFiles.map((file) => {
                  if (file.mimeType === "application/vnd.google-apps.document") {
                    return file.name + ".docx"
                  }
                  if (file.mimeType === "application/vnd.google-apps.spreadsheet") {
                    return file.name + ".xlsx"
                  }
                  if (file.mimeType === "application/vnd.google-apps.presentation") {
                    return file.name + ".pptx"
                  }
                  return file.name
                }),
              )
              const files = googleFiles.map(async (file) => {
                const response = await apiClient.post("google/files/download", {
                  json: {
                    file_id: file.id,
                    file_name: file.name,
                    file_path: "",
                    mime_type: file.mimeType,
                  },
                })
                if (file.mimeType === "application/vnd.google-apps.document") {
                  file.name += ".docx"
                }
                if (file.mimeType === "application/vnd.google-apps.spreadsheet") {
                  file.name += ".xlsx"
                }
                if (file.mimeType === "application/vnd.google-apps.presentation") {
                  file.name += ".pptx"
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
        open={picker === "knowledge-base" || picker === "search-path"}
        onOpenChange={(open) => !open && setPicker(undefined)}
        multiple
        selectionMode={picker === "knowledge-base" ? "files" : "folders"}
        onPick={async (selectedFiles, meta) => {
          if (meta?.kind === "folders") {
            if (selectedFiles.length === 0) {
              return
            }
            setTools((old) => {
              if (mode === "manual") {
                return old.includes("search") ? [] : ["search"]
              }
              // agent mode: toggle search on/off
              return old.includes("search") ? old.filter((m) => m !== "search") : [...old, "search"]
            })
            setSearchPaths(selectedFiles)
            return
          }
          downloadAndAttachFiles(selectedFiles)
        }}
      />
    </div>
  )
}
