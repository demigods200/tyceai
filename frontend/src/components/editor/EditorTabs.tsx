import useTabs from "@/hooks/use-tabs"
import { IconFile, IconPlus, IconX } from "@tabler/icons-react"
import clsx from "clsx"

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
  const { tabs, currentTab, closeAll, closeTab, closeOther, switchTab } = useTabs()

  return (
    <Tabs value={currentTab ?? "New Document.tc"} onValueChange={switchTab}>
      <TabsList className="gap-0 p-0 h-full">
        {tabs.map((tab) => (
          <ContextMenu key={tab}>
            <TabsTrigger
              className="text-sm font-normal gap-2 p-2 select-none min-w-32 justify-between h-full border-0 border-r border-r-gray-200 data-[state=active]:border-r data-[state=active]:bg-transparent rounded-none"
              value={tab}
              asChild>
              <ContextMenuTrigger asChild>
                <div>
                  <IconFile className="size-4" />
                  {tab.split("/").at(-1)}
                  <Button variant="ghost" size="icon" className={clsx("size-6", tabs.length <= 1 && "opacity-0 pointer-events-none")} onClick={() => closeTab(tab)}>
                    <IconX />
                  </Button>
                </div>
              </ContextMenuTrigger>
            </TabsTrigger>
            <ContextMenuContent className="bg-white">
              <ContextMenuItem disabled onClick={closeAll}>
                Copy Link
              </ContextMenuItem>
              <ContextMenuItem disabled onClick={closeAll}>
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
        ))}
        {!currentTab && (
          <ContextMenu>
            <TabsTrigger
              className="text-sm font-normal gap-2 p-2 select-none min-w-32 justify-between h-full border-0 border-r border-r-gray-200 data-[state=active]:border-r data-[state=active]:bg-transparent rounded-none"
              value="New Document.tc"
              asChild>
              <ContextMenuTrigger asChild>
                <div>
                  <IconFile className="size-4" />
                  New Document.tc
                  <Button variant="ghost" size="icon" className={clsx("size-6", tabs.length === 0 && "opacity-0 pointer-events-none")} onClick={() => closeTab(undefined)}>
                    <IconX />
                  </Button>
                </div>
              </ContextMenuTrigger>
            </TabsTrigger>
            <ContextMenuContent className="bg-white">
              <ContextMenuItem onClick={() => closeTab(null)}>Close</ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        )}
        {currentTab && (
          <Button variant="ghost" size="icon" className={clsx("size-8 ml-2")} onClick={() => switchTab(undefined)}>
            <IconPlus />
          </Button>
        )}
      </TabsList>
    </Tabs>
  )
}
