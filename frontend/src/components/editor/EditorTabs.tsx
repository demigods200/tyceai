import { useEffect, useState } from "react"
import useTabs from "@/hooks/use-tabs"
import { useTabStore, type Tab } from "@/stores/tab-store"
import { IconPlus, IconX } from "@tabler/icons-react"
import clsx from "clsx"
import { flushSync } from "react-dom"

import { cn } from "@/lib/utils"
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
      <TabsList className="gap-0 p-0 h-full max-w-[96cqi] justify-start">
        {tabs.map((tab) => {
          const fileName = tab.url?.split("/").at(-1) ?? "New Document.tc"
          const stem = fileName.split(".").slice(0, -1).join(".")

          return (
            <ContextMenu key={tab.id}>
              <TabsTrigger
                className="group flex shrink text-sm text-ellipsis font-normal gap-2 p-2 select-none min-w-2 w-56 max-w-56 justify-center h-full border-0 border-r border-r-gray-200 data-[state=active]:border-r data-[state=active]:bg-transparent rounded-none overflow-clip animate-grow will-change-[max-width]"
                title={fileName}
                value={tab.id}
                asChild>
                <ContextMenuTrigger asChild>
                  <div className="@container">
                    <FileTypeIcon
                      name={fileName}
                      className="min-w-4 size-4 @max-[36px]:group-data-[state=active]:hidden"
                    />
                    {isRenaming && tab.id === currentTab.id ? (
                      <input
                        className="w-[calc(100cqi_-_32px_-_24px)] text-ellipsis outline-none"
                        defaultValue={stem}
                        autoFocus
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
                      <span
                        className={cn(
                          "text-ellipsis overflow-clip",
                          "@min-[48px]:w-[calc(100cqi_-_32px_-_24px)]",
                          "@max-[64px]:group-data-[state=inactive]:w-[calc(100cqi_-_24px)]",
                          "@max-[30px]:group-data-[state=inactive]:hidden",
                          "@max-[56px]:group-data-[state=active]:hidden",
                        )}>
                        {fileName}
                      </span>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="min-w-6 size-6 @max-[64px]:group-data-[state=inactive]:hidden"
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
                {tab.id === currentTab.id && (
                  <>
                    <ContextMenuItem
                      onClick={() => {
                        flushSync(() => {
                          setIsRenaming(true)
                        })
                        // HACK: we need this timeout for some reason otherwise input element doesn't get focus
                        setTimeout(() => {
                          ; (document.querySelector(`input[value="${stem}"]`) as HTMLElement)?.focus()
                        }, 1)
                      }}>
                      Rename File
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                  </>
                )}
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
          className={clsx("min-w-8 size-8 ml-2")}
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
