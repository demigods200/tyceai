import { useEffect, useState } from "react"
import { useEditMessageState } from "@/contexts/edit-message-context"
import useAttachments from "@/hooks/use-attachment"
import { useChat } from "@/hooks/use-chat"
import { useEditorStore } from "@/hooks/use-editor-store"
import useGoogleToken from "@/hooks/use-google-token"
import useWorkspace from "@/hooks/use-workspace"
import { S3Folder, S3FolderExtensions } from "@/services/allServices"
import { useAttachmentStore, type Attachment } from "@/stores/attachment-store"
import { useWorkspaceStore } from "@/stores/workspace-store"
import type { AgentMode, AgentTool, ModelId, UserMessage } from "@/types/chat"
import type { Prompt } from "@/types/prompt"
import {
  IconArrowForward,
  IconArrowUp,
  IconBook,
  IconBrain,
  IconBrandGoogleDrive,
  IconCheck,
  IconChevronDown,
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
import { marked } from "marked"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"
import TurndownService from "turndown"
// @ts-expect-error types not available
import * as gfmPlugin from "turndown-plugin-gfm"

import PromptToggle from "@/components/chat/prompt-menu"
import GoogleDrivePicker from "@/components/file-manager/google-drive-picker.client"
import KnowledgeBaseSelector from "@/components/file-manager/knowledge-base-selector"
import { getFormattedHTML } from "@/lib/aiEditUtils"
import { ALLOWED_URI_REGEXP, DEFAULT_DOCUMENT_PATH } from "@/lib/constants"
import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import IconMessageSparkle from "../icons/IconMessageSparkle"
import { Button } from "../ui/button"
import { Label } from "../ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Switch } from "../ui/switch"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip"
import ComposeInput from "./compose/input"
import type { UserPromptProps } from "./pydantic-message/types"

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
    const id = element.getAttribute("data-id") || ""
    const label = (element.getAttribute("data-label") || "").trim()
    return `[${label}](tyce://mention/${encodeURIComponent(id)})`
  },
})

type ModelOption = {
  id: ModelId
  name: string
  enabled: boolean
}

const AVAILABLE_MODELS: ModelOption[] = [
  { id: "gpt-5.1-2025-11-13", name: "GPT-5.1", enabled: import.meta.env.PROD },
  { id: "gpt-4.1-2025-04-14", name: "GPT-4.1", enabled: import.meta.env.PROD },
  { id: "claude-sonnet-4-5-20250929", name: "Sonnet 4.5", enabled: import.meta.env.DEV },
  { id: "claude-haiku-4-5-20251001", name: "Haiku 4.5", enabled: import.meta.env.DEV },
  { id: "claude-opus-4-5-20251101", name: "Opus 4.5", enabled: import.meta.env.DEV },
  { id: "google-gla:gemini-3-pro-preview", name: "Gemini 3 Pro", enabled: import.meta.env.DEV },
  { id: "google-gla:gemini-flash-latest", name: "Gemini Flash", enabled: import.meta.env.DEV },
]

const DEFAULT_MODEL: ModelId = "gpt-5.1-2025-11-13"

export default function ComposeMessage(props: Props) {
  const [isUploading, setIsUploading] = useState(false)
  const [message, setMessage] = useState("")
  const [mode, setMode] = useState<AgentMode>("manual")
  const [tools, setTools] = useState<AgentTool[]>([])
  const [searchPaths, setSearchPaths] = useState<Array<string>>([])
  const [selectedModel, setSelectedModel] = useState<ModelId>(DEFAULT_MODEL)
  const token = useGoogleToken()

  const navigate = useNavigate()
  const location = useLocation()
  const pathname = location.pathname
  const [searchParams] = useSearchParams()

  const [picker, setPicker] = useState<"drive" | "knowledge-base" | "search-path" | undefined>(() =>
    searchParams.has("drive") ? "drive" : undefined,
  )
  const [isModelPopoverOpen, setIsModelPopoverOpen] = useState(false)

  const { currentTab, autoApply, setAutoApply } = useWorkspaceStore((state) => state)
  const { virtualPath = DEFAULT_DOCUMENT_PATH } = currentTab?.metadata ?? {}
  const pageMode = searchParams.get("mode")
  const [inlineContext, setInlineContext] = useState<{ documentId: string; context: string }>()
  const { attachments, setAttachments, initAttachments, addDocumentContext, setAddDocumentContext } =
    useAttachmentStore((state) => state)
  const { addAttachments } = useAttachments()

  const { editMessage, setEditMessage } = useEditMessageState()
  const { openTab } = useWorkspace()

  function listener(e: CustomEvent<typeof inlineContext>) {
    setInlineContext(e.detail)
  }

  const handleEditMessage = (messageProps: UserPromptProps) => {
    if (messageProps) {
      const html = marked(messageProps.content, { async: false })

      setMessage(DOMPurify.sanitize(html, { ALLOWED_URI_REGEXP }))
      setTools(messageProps.toolset_choice || [])
      if (messageProps.search_filters?.length !== 0) {
        setSearchPaths(messageProps.search_filters || [])
      }

      // Set attachments from the message
      if (messageProps.attachments && messageProps.attachments.length > 0) {
        const attachmentObjects = messageProps.attachments.map((attachment) => ({
          documentId: attachment.documentId,
          name: attachment.name,
          virtual_path: attachment.virtual_path,
          status: "completed" as const,
        }))
        setAttachments(attachmentObjects as Attachment[])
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
      handleEditMessage(editMessage)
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

  // Handle chat change
  useEffect(() => {
    if (editMessage) {
      setEditMessage(null)
    }
  }, [searchParams.get("chatId")])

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

    const { id: documentId, virtualPath = DEFAULT_DOCUMENT_PATH } =
      useWorkspaceStore.getState().currentTab?.metadata ?? {}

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
      attachments: args.attachments,
      model: selectedModel,
      // attachments_processed: Object.fromEntries(args.attachments.map((a) => [a.original_url, a.processed_urls || []])),
    }

    if (addDocumentContext) {
      // use latest editor from store
      payload.document_id = documentId
      payload.document = { virtual_path: virtualPath }

      const { editor } = useEditorStore.getState()
      // only attachment context when tyce file is opened otherwise it will be fetched from s3 on backend
      if (!virtualPath || virtualPath.endsWith(`.${TyceFile.Document}`)) {
        payload.document_context = getFormattedHTML(editor)
        payload.attachments = payload.attachments.filter((att) => att.documentId !== documentId)
      } else {
        // remove edit tool when interacting with non tyce document
        args.tools = args.tools.filter((tool) => tool !== "edit")
      }
      if (editor && !editor?.isEditable) {
        args.tools = args.tools.filter((tool) => tool !== "edit")
      }
      payload.document_id = documentId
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
            <TooltipContent className="max-w-xl editor-ui">
              <div className="text-sm">
                <div className="font-medium mb-1">Original message:</div>
                <div className="text-gray-600">{editMessage?.content}</div>
              </div>
            </TooltipContent>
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
            <TooltipContent className="max-w-xl editor-ui">
              <div className="ProseMirror" dangerouslySetInnerHTML={{ __html: inlineContext.context }} />
            </TooltipContent>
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
              key={attachment.documentId}
              className={cn(
                "flex item-center w-[calc(50%_-_6px)] @md:w-[calc(33%_-_6px)] @xl:w-[calc(25%_-_6px)] justify-between bg-[#F6F7F8] p-1 rounded-lg",
              )}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    className="px-1 h-6 max-w-4/5 justify-start hover:bg-transparent"
                    disabled={attachment.status !== "completed"}
                    onClick={() => openTab({ documentId: attachment.documentId, mode: "editor" })}>
                    <FileTypeIcon name={attachment.name} />
                    <span className="truncate">{attachment.name}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{attachment.name}</p>
                </TooltipContent>
              </Tooltip>
              <Button
                size="icon"
                variant="secondary"
                className="size-6 min-w-6 group"
                data-status={attachment.status}
                onClick={() => {
                  setAttachments((oldAttch) => oldAttch.filter((attch) => attch.documentId !== attachment.documentId))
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
        <TooltipProvider disableHoverableContent>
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
              <TooltipContent side="top">Add</TooltipContent>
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
            <TooltipContent side="top">Search</TooltipContent>
          </Tooltip>
          <div className="inline-flex shadow-[0px_-1.5px_2.5px_0px_#0000001A_inset] rounded-lg">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  id="generate-toggle"
                  variant="outline"
                  disabled={
                    !virtualPath.endsWith("." + TyceFile.Document) ||
                    currentTab?.readonly ||
                    !pathname.includes("workspace")
                  }
                  className={cn(
                    "gap-1 bg-transparent max-h-max py-1.5 pl-2 pr-1 rounded-l-lg rounded-r-none border-r-0 [&_span]:hidden @md:[&_span]:inline-block [&_svg]:size-5",
                    tools.includes("edit") &&
                      virtualPath.endsWith(`.${TyceFile.Document}`) &&
                      !currentTab?.readonly &&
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
              <TooltipContent side="top">Generate</TooltipContent>
            </Tooltip>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={
                    !virtualPath.endsWith("." + TyceFile.Document) ||
                    currentTab?.readonly ||
                    !pathname.includes("workspace")
                  }
                  className={cn(
                    "gap-1 bg-transparent max-h-max py-1.5 px-1 rounded-r-lg rounded-l-none border-l-0 [&_svg]:size-5",
                    tools.includes("edit") &&
                      virtualPath.endsWith(`.${TyceFile.Document}`) &&
                      !currentTab?.readonly &&
                      "bg-neutral-100 text-primary hover:text-primary [&_svg]:text-primary border-primary",
                  )}>
                  <IconChevronDown />
                </Button>
              </PopoverTrigger>
              <PopoverContent side="top" className="w-40 p-1" align="end">
                <Label
                  htmlFor="auto-apply"
                  className="text-sm font-normal cursor-pointer flex items-center justify-between hover:bg-neutral-100 p-1.5 rounded-md">
                  Auto-apply
                  <Switch id="auto-apply" checked={autoApply} onCheckedChange={setAutoApply} className="scale-80" />
                </Label>
              </PopoverContent>
            </Popover>
          </div>
        </TooltipProvider>
        <PromptToggle
          className="ml-auto"
          onInsert={(item: Prompt) => {
            const content = item.content ?? ""
            const html = marked(content, { async: false }) as string
            const cleanHTML = DOMPurify.sanitize(html, { ALLOWED_URI_REGEXP })
            setMessage((prev) => prev + cleanHTML)
            document.getElementById("rich-compose")?.focus()
          }}
        />
        <Popover open={isModelPopoverOpen} onOpenChange={setIsModelPopoverOpen}>
          <PopoverTrigger asChild>
            <Button
              size="icon"
              variant="outline"
              className="size-8 rounded-lg bg-transparent [&_svg]:size-5 text-neutral-600 hover:text-neutral-900">
              <IconBrain />
            </Button>
          </PopoverTrigger>
          <PopoverContent side="top" className="w-56 p-2" align="end">
            <div className="flex flex-col gap-1">
              {AVAILABLE_MODELS.map(
                (model: ModelOption) =>
                  model.enabled && (
                    <button
                      key={model.id}
                      onClick={() => {
                        setSelectedModel(model.id)
                        setIsModelPopoverOpen(false)
                      }}
                      className={cn(
                        "flex items-center justify-between px-2 py-2 text-sm rounded-md hover:bg-neutral-100 transition-colors text-left",
                        selectedModel === model.id && "bg-neutral-100",
                      )}>
                      <span className="font-medium">{model.name}</span>
                      {selectedModel === model.id && <IconCheck className="size-4 text-primary" />}
                    </button>
                  ),
              )}
            </div>
          </PopoverContent>
        </Popover>
        <Button
          id="send-button"
          size="icon"
          variant="primary"
          className="group size-8 rounded-lg"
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
      {picker === "drive" && !isServer && (
        <GoogleDrivePicker
          title="Select file to attach"
          open={picker === "drive"}
          onClose={() => {
            setPicker(undefined)
            const search = new URLSearchParams(searchParams)
            search.delete("drive")
            navigate(pathname + "?" + search.toString(), { replace: true })
          }}
          token={token}
          onPick={async (googleFiles) => {
            const attachmentIds = initAttachments(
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
                return `attachments/${file.name}`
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
            addAttachments(processedFiles, attachmentIds)
          }}
        />
      )}
      <KnowledgeBaseSelector
        open={picker === "knowledge-base" || picker === "search-path"}
        onOpenChange={(open) => !open && setPicker(undefined)}
        multiple
        selectionMode={picker === "knowledge-base" ? "files" : "folders"}
        onPick={async (selectedFiles, selectedPaths, meta) => {
          if (meta?.kind === "folders") {
            if (selectedPaths?.length === 0) {
              return
            }
            setTools((old) => {
              if (mode === "manual") {
                return old.includes("search") ? [] : ["search"]
              }
              // agent mode: toggle search on/off
              return old.includes("search") ? old.filter((m) => m !== "search") : [...old, "search"]
            })
            setSearchPaths(selectedPaths ?? [])
            return
          }
          try {
            setAttachments((old) =>
              old.concat(
                selectedFiles?.map((file) => ({
                  documentId: file.documentId,
                  name: file.path.split("/").pop() ?? "",
                  virtual_path: file.path,
                  status: "completed",
                })) ?? [],
              ),
            )
            return
          } catch (error) {
            console.error("Failed to download documents from knowledge base:", error)
            toast.error("Failed to attach document")
          }
        }}
      />
    </div>
  )
}
