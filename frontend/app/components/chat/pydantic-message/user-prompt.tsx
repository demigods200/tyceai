import { useEditMessageState } from "@/contexts/edit-message-context"
import useWorkspace from "@/hooks/use-workspace"
import { IconArrowForward, IconCopy, IconEdit, IconFolder, IconQuote, IconX } from "@tabler/icons-react"
import { toast } from "sonner"
import TurndownService from "turndown"

import FileTypeIcon from "@/components/icons/file-type-icon"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { getDriveName } from "@/lib/constants"
import { cn } from "@/lib/utils"
import ChatMarkdown from "../chat-markdown-old"
import type { UserPromptProps } from "./types"

type Props = UserPromptProps

export default function UserPrompt(props: Props) {
  const { content, inline_context, document, attachments, search_filters, id: message_id, document_id } = props
  const { editMessage, setEditMessage } = useEditMessageState()
  const { openTab } = useWorkspace()
  const turndownService = new TurndownService()

  turndownService.addRule("mention", {
    filter: (node) =>
      node.nodeName === "A" && ((node as HTMLAnchorElement).getAttribute("href") || "").startsWith("tyce://mention/"),
    replacement: (_content, node) => {
      const a = node as HTMLAnchorElement
      const href = a.getAttribute("href") || ""
      const id = a.getAttribute("data-id") || (href.startsWith("tyce://mention/") ? href.split("/").pop() || "" : "")
      const path = a.getAttribute("data-path") || ""
      const isLongDoc = a.getAttribute("data-is-long-document") === "true"
      const isFolder = a.getAttribute("data-is-folder") === "true"
      const params = new URLSearchParams()
      if (isLongDoc) params.set("isLongDocument", "true")
      if (isFolder) params.set("isFolder", "true")
      const paramStr = params.toString() ? `?${params.toString()}` : ""
      return `[${path}](tyce://mention/${encodeURIComponent(id || "")}${paramStr})`
    },
  })

  const handleCopyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(content)
      toast.success("Message copied to clipboard", { id: "copy-message" })
    } catch (error) {
      toast.error("Failed to copy message", { id: "copy-message" })
    }
  }

  const onCopy = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed) return
    const anchorNode = sel.anchorNode
    if (!anchorNode) return

    try {
      const range = sel.getRangeAt(0)
      const frag = range.cloneContents()
      const tmp = window.document.createElement("div")

      const findAnchorParent = (node: Node | null): HTMLAnchorElement | null => {
        while (node && node !== e.currentTarget) {
          if (node.nodeName === "A") return node as HTMLAnchorElement
          node = node.parentNode
        }
        return null
      }

      const startAnchor = findAnchorParent(range.startContainer)
      const endAnchor = findAnchorParent(range.endContainer)

      if (startAnchor && startAnchor === endAnchor) {
        const anchorClone = startAnchor.cloneNode(false) as HTMLAnchorElement
        anchorClone.appendChild(frag)
        tmp.appendChild(anchorClone)
      } else {
        tmp.appendChild(frag)
      }

      const html = tmp.innerHTML
      const md = turndownService.turndown(html).trim()
      e.preventDefault()
      e.clipboardData?.setData("text/plain", md)
    } catch {}
  }

  return (
    <div data-testid="user-message" data-type="user" className="@container group">
      <div className="relative flex flex-col p-4 mt-4 bg-[#F6F6F8] ml-auto max-w-max rounded-2xl border-2 border-white">
        {editMessage?.id === message_id && (
          <Button
            variant="ghost"
            size="sm"
            className="absolute -top-2 -right-2 h-6 w-6 p-0 bg-white shadow-sm border transition-all duration-200 ease-in-out transform scale-85 translate-y-1"
            onClick={() => {
              setEditMessage(null)
            }}>
            <IconX className="h-3 w-3" />
          </Button>
        )}
        <div onCopy={onCopy}>
          <ChatMarkdown>{content}</ChatMarkdown>
        </div>
        {document && (
          <button
            className="flex items-center gap-2 flex-1 mt-2 cursor-pointer"
            onClick={() => openTab({ documentId: document_id, mode: "editor" })}>
            <IconArrowForward className="size-4" />
            <span className="max-w-[calc(100cqi_-_16px_-_16px_-_32px)] text-xs text-gray-700 overflow-ellipsis truncate">
              {document.virtual_path.split("/").at(-1)}
            </span>
          </button>
        )}

        {inline_context && (
          <Tooltip>
            <TooltipTrigger>
              <div className="flex items-center gap-2 flex-1 mt-2">
                <IconQuote className="size-4" />
                <span className="max-w-[calc(100cqi_-_16px_-_16px_-_32px)] text-xs text-gray-700 truncate overflow-ellipsis">
                  Quote
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent className="max-w-xl" side="bottom">
              <div className="ProseMirror" dangerouslySetInnerHTML={{ __html: inline_context }} />
            </TooltipContent>
          </Tooltip>
        )}

        {(() => {
          // Split attachments into files and folders
          const fileAttachments = attachments?.filter((a) => a.type !== "folder") ?? []
          const folderAttachments = attachments?.filter((a) => a.type === "folder") ?? []
          // Backward compat: use search_filters for folders if no folder attachments exist
          const folderPaths =
            folderAttachments.length > 0 ? folderAttachments.map((f) => f.virtual_path) : (search_filters ?? [])

          if (fileAttachments.length === 0 && folderPaths.length === 0) return null

          return (
            <div className="w-full flex flex-wrap gap-2 mt-2">
              {folderPaths.map((path, index) => (
                <Tooltip key={`folder-${index}`}>
                  <TooltipTrigger asChild>
                    <div className="flex items-center justify-between max-w-[280px] rounded-lg cursor-default">
                      <div className="flex items-center gap-2 flex-1">
                        <IconFolder className="size-4 text-primary shrink-0" />
                        <span className="max-w-[calc(280px_-_16px_-_16px_-_32px)] text-xs text-gray-700 truncate overflow-ellipsis">
                          {path.split("/").filter(Boolean).pop() || path}
                        </span>
                      </div>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <span className="text-xs">
                      {(() => {
                        const parts = path.split("/").filter(Boolean)
                        if (parts.length > 0) {
                          parts[0] = getDriveName(parts[0])
                        }
                        return parts.join(" / ") || path
                      })()}
                    </span>
                  </TooltipContent>
                </Tooltip>
              ))}
              {fileAttachments.map((file, index) => (
                <button
                  key={`file-${index}`}
                  className="flex items-center justify-between max-w-[280px] rounded-lg cursor-pointer hover:underline"
                  onClick={() => openTab({ documentId: file.documentId, mode: "editor" })}>
                  <div className="flex items-center gap-2 flex-1">
                    <FileTypeIcon name={file.name || ""} className="size-4" />
                    <span className="max-w-[calc(280px_-_16px_-_16px_-_32px)] text-xs text-gray-700 truncate overflow-ellipsis">
                      {file.name || file.virtual_path.split("/").at(-1) || ""}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )
        })()}
      </div>
      <div className="flex items-center justify-end my-1 mx-2 text-gray-500">
        <TooltipProvider disableHoverableContent>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                data-testid="copy-message-button"
                className={cn(
                  "size-8 p-2 rounded-lg hover:bg-black/10 transition-all duration-200 opacity-0 -translate-y-1",
                  editMessage?.id !== message_id
                    ? "group-hover:opacity-100 group-hover:translate-y-0"
                    : "pointer-events-none",
                )}
                onClick={handleCopyToClipboard}>
                <IconCopy className="h-3 w-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Copy</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                data-testid="edit-message-button"
                className={cn(
                  "size-8 p-2 rounded-lg hover:bg-black/10 transition-all duration-200 opacity-0 -translate-y-1",
                  editMessage?.id !== message_id
                    ? "group-hover:opacity-100 group-hover:translate-y-0"
                    : "pointer-events-none",
                )}
                onClick={() => setEditMessage(props)}>
                <IconEdit className="h-3 w-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Edit</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  )
}
