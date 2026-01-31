import { useEffect, useRef, useState } from "react"
import useWorkspace from "@/hooks/use-workspace"
import { useComposeStore } from "@/stores/compose-store"
import { useWorkspaceStore, type Tab } from "@/stores/workspace-store"
import { IconLock, IconPlus, IconX } from "@tabler/icons-react"
import clsx from "clsx"
import { flushSync } from "react-dom"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import CopyDialog from "../file-manager/copy-dialog"
import MoveSelector from "../file-manager/move-selector"
import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "../ui/context-menu"
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs"

export default function EditorTabs() {
  const { tabs, currentTab } = useWorkspaceStore((state) => state)
  const { closeAll, closeTab, closeOther, openTab, switchTab } = useWorkspace()
  const ref = useRef<React.ComponentRef<"input">>(null)
  const [isRenaming, setIsRenaming] = useState(false)
  const [moveDialogTab, setMoveDialogTab] = useState<Tab | null>(null)
  const [copyDialogTab, setCopyDialogTab] = useState<Tab | null>(null)
  const setDocumentMeta = useWorkspaceStore((store) => store.setDocumentMeta)
  const { addAttachment } = useComposeStore()

  function onRenameStart() {
    setIsRenaming(true)
    setTimeout(() => ref.current?.focus(), 1)
  }

  function onRename(tab: Tab, name: string) {
    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error("Name cannot be empty")
      return
    }
    if (trimmedName.includes("/")) {
      toast.error('Name cannot contain "/"')
      return
    }

    const ext = tab.metadata?.virtualPath?.split("/").at(-1)?.split(".").at(-1) ?? "tc"
    const newFileName = `${trimmedName}.${ext}`
    const evt = new CustomEvent("onrenameend", { detail: { tab, name: newFileName } })
    document.dispatchEvent(evt)
    setIsRenaming(false)
  }

  useEffect(() => {
    document.addEventListener("onrenamestart", onRenameStart)
    return () => {
      document.removeEventListener("onrenamestart", onRenameStart)
    }
  }, [])

  return (
    <Tabs
      className="flex-1"
      value={currentTab?.id ?? ""}
      onValueChange={(tabId) => {
        const tab = tabs.find((t) => t.id === tabId)
        if (tab) {
          switchTab(tab)
        }
      }}>
      <TabsList className="flex gap-0 p-0 h-full max-w-[calc(100cqi_-_80px)] justify-start">
        {tabs.map((tab) => {
          const fileName = tab.metadata?.virtualPath?.split("/").at(-1) ?? "New Document.tc"

          return (
            <ContextMenu key={tab.id}>
              <TabsTrigger
                data-testid="tab"
                className={cn(
                  "group flex shrink text-sm text-ellipsis font-normal gap-2 p-2 select-none min-w-2 w-56 max-w-56 justify-center h-full border-0 border-r",
                  "border-r-gray-200 rounded-none overflow-clip animate-grow will-change-[max-width] border-b",
                  "data-[state=active]:border-r data-[state=active]:bg-transparent data-[state=inactive]:border-b-gray-200 data-[state=active]:border-b-white",
                )}
                title={fileName}
                value={tab.id}
                asChild>
                <ContextMenuTrigger asChild>
                  <div className="@container">
                    <FileTypeIcon
                      name={fileName}
                      className="min-w-4 size-4 @max-[36px]:group-data-[state=active]:hidden"
                    />
                    {isRenaming && tab.id === currentTab?.id ? (
                      <input
                        className="w-[calc(100cqi_-_32px_-_24px)] text-ellipsis outline-none"
                        defaultValue={(currentTab?.metadata?.virtualPath?.split("/").at(-1) ?? "New Document.tc")
                          .split(".")
                          .slice(0, -1)
                          .join(".")}
                        ref={ref}
                        onFocus={(e) => e.currentTarget.select()}
                        onBlur={(e) => onRename(tab, e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            onRename(tab, e.currentTarget.value)
                          }
                          if (e.key === "Escape") {
                            setIsRenaming(false)
                          }
                        }}
                      />
                    ) : (
                      <div className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
                        <span
                          className={cn(
                            "text-ellipsis overflow-hidden whitespace-nowrap group-data-[state=active]:font-medium",
                            "@max-[30px]:group-data-[state=inactive]:hidden",
                            "@max-[56px]:group-data-[state=active]:hidden",
                          )}>
                          {fileName}
                        </span>
                        {tab.readonly && (
                          <IconLock className="size-4 shrink-0 group-data-[state=inactive]:opacity-50" color="gray" />
                        )}
                      </div>
                    )}
                    <Button
                      data-testid="close-tab"
                      variant="ghost"
                      size="icon"
                      className="min-w-6 size-6 @max-[64px]:group-data-[state=inactive]:hidden group-data-[state=inactive]:opacity-0 group-data-[state=inactive]:group-hover:opacity-100"
                      onMouseDown={(e) => {
                        e.stopPropagation()
                        closeTab(tab)
                        setIsRenaming(false)
                      }}>
                      <IconX />
                    </Button>
                  </div>
                </ContextMenuTrigger>
              </TabsTrigger>
              <ContextMenuContent className="bg-white" onCloseAutoFocus={(e) => e.preventDefault()}>
                <ContextMenuItem
                  disabled={!tab.documentId || tab.readonly}
                  onClick={() => {
                    setCopyDialogTab(tab)
                  }}>
                  Make a Copy
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={!tab.documentId}
                  onClick={() => {
                    if (fileName && tab.documentId) {
                      addAttachment({
                        type: "file",
                        documentId: tab.documentId,
                        name: fileName,
                        virtual_path: tab.metadata?.virtualPath || "",
                        status: "completed",
                      })
                    } else {
                      console.error("TabContext: Could not add to chat with invalid file_name or id:", tab)
                    }
                  }}>
                  Add to Chat
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  disabled={tab.readonly}
                  onClick={() => {
                    if (tab.id !== currentTab?.id) {
                      flushSync(() => {
                        switchTab(tab)
                      })
                    }
                    onRenameStart()
                  }}>
                  Rename
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={!tab.documentId || tab.readonly}
                  onClick={() => {
                    setMoveDialogTab(tab)
                  }}>
                  Move
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem onClick={() => closeTab(tab)}>Close</ContextMenuItem>
                <ContextMenuItem onClick={() => closeOther(tab)}>Close Other Tabs</ContextMenuItem>
                <ContextMenuItem onClick={closeAll}>Close All</ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          )
        })}
        <div className="flex items-center border-b border-b-gray-200 h-full flex-1">
          <Button
            data-testid="new-tab"
            variant="ghost"
            size="icon"
            className={clsx("min-w-8 size-8 mx-1")}
            onClick={() => {
              openTab({ documentId: null, forceNewTab: true })
              setIsRenaming(false)
            }}>
            <IconPlus />
          </Button>
        </div>
      </TabsList>
      <CopyDialog
        open={!!copyDialogTab}
        documentId={copyDialogTab?.documentId}
        currentName={copyDialogTab?.metadata?.virtualPath?.split("/").at(-1) ?? "New Document.tc"}
        currentPath={copyDialogTab?.metadata?.virtualPath?.split("/").slice(0, -1) ?? []}
        onPopoverClose={(documentId?: string) => {
          setCopyDialogTab(null)
          documentId && openTab({ documentId })
        }}>
        <div />
      </CopyDialog>
      {!moveDialogTab?.readonly && (
        <MoveSelector
          open={!!moveDialogTab}
          sourceFiles={[
            {
              documentId: moveDialogTab?.documentId ?? "",
              name: moveDialogTab?.metadata?.virtualPath?.split("/").at(-1) ?? "New Document.tc",
              path: moveDialogTab?.metadata?.virtualPath ?? "",
              isFolder: moveDialogTab?.metadata?.isFolder ?? false,
              uploadDate: "",
              size: null,
              ingestionStatus: undefined,
            },
          ]}
          onMove={(path?: string) => {
            if (!path || !moveDialogTab?.metadata) {
              setMoveDialogTab(null)
              return
            }
            const fileName = moveDialogTab.metadata.virtualPath?.split("/").at(-1) ?? "New Document.tc"
            const newVirtualPath = `${path}/${fileName}`
            setDocumentMeta(moveDialogTab.documentId, { ...moveDialogTab.metadata, virtualPath: newVirtualPath })
            setMoveDialogTab(null)
          }}
          onOpenChange={() => setMoveDialogTab(null)}>
          <div />
        </MoveSelector>
      )}
    </Tabs>
  )
}
