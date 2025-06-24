import { useEffect, useState } from "react"
import useTabs from "@/hooks/use-tabs"
import { useTabStore } from "@/providers/tab-provider"
import { Tab } from "@/stores/tab-store"
import { IconPlus, IconX } from "@tabler/icons-react"
import clsx from "clsx"

import FileTypeIcon from "../file-manager/FileTypeIcon"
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
  const { tabs, currentTab } = useTabStore((state) => state)
  const { closeAll, closeTab, closeOther, openTab, switchTab } = useTabs()
  const [isRenaming, setIsRenaming] = useState(false)

  function onRenameStart() {
    setIsRenaming(true)
  }

  function onRename(tab: Tab, name: string) {
    const evt = new CustomEvent("onrenameend", { detail: { tab, name } })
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
    <Tabs value={currentTab?.id} onValueChange={switchTab}>
      <TabsList className="gap-0 p-0 h-full">
        {tabs.map((tab) => {
          const fileName = tab.url?.split("/").at(-1) ?? "New Document.tc"
          const stem = fileName.split(".").slice(0, -1).join(".")

          return (
            <ContextMenu key={tab.id}>
              <TabsTrigger
                className="text-sm text-ellipsis font-normal gap-2 p-2 select-none w-48 justify-between h-full border-0 border-r border-r-gray-200 data-[state=active]:border-r data-[state=active]:bg-transparent rounded-none"
                title={fileName}
                value={tab.id}
                asChild>
                <ContextMenuTrigger asChild>
                  <div className="@container">
                    <FileTypeIcon name={fileName} className="size-4" />
                    {tab.id === currentTab.id && isRenaming ? (
                      <input
                        className="max-w-[calc(100cqi_-_32px_-_24px)] text-ellipsis outline-none"
                        defaultValue={stem}
                        onBlur={(e) => onRename(tab, e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            onRename(tab, e.currentTarget.value)
                          }
                        }}
                      />
                    ) : (
                      <span className="max-w-[calc(100cqi_-_32px_-_24px)] text-ellipsis overflow-clip">{fileName}</span>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6"
                      onClick={() => {
                        closeTab(tab)
                        setIsRenaming(false)
                      }}>
                      <IconX />
                    </Button>
                  </div>
                </ContextMenuTrigger>
              </TabsTrigger>
              <ContextMenuContent className="bg-white">
                <ContextMenuItem disabled onClick={closeAll}>
                  Copy Link
                </ContextMenuItem>
                <ContextMenuItem
                  onClick={() => {
                    setIsRenaming(true)
                  }}>
                  Rename File
                </ContextMenuItem>
                <ContextMenuItem disabled onClick={closeAll}>
                  Reload Tab
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem onClick={() => closeTab(tab)}>Close</ContextMenuItem>
                <ContextMenuItem onClick={() => closeOther(tab)}>Close Other Tabs</ContextMenuItem>
                <ContextMenuItem onClick={closeAll}>Close All</ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          )
        })}
        <Button
          variant="ghost"
          size="icon"
          className={clsx("size-8 ml-2")}
          onClick={() => {
            openTab(undefined)
            setIsRenaming(false)
          }}>
          <IconPlus />
        </Button>
      </TabsList>
    </Tabs>
  )
}
