import useTabs from "@/hooks/use-tabs"
import { IconFile, IconPlus, IconX } from "@tabler/icons-react"
import clsx from "clsx"

import { Button } from "../ui/button"
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs"

export default function EditorTabs() {
  const { tabs, currentTab, closeTab, switchTab } = useTabs()

  return (
    <Tabs value={currentTab ?? "New Document.tc"} onValueChange={switchTab}>
      <TabsList className="gap-0 p-0 h-full">
        {!currentTab && (
          <TabsTrigger
            className="text-sm font-normal gap-2 p-2 select-none min-w-32 justify-between h-full border-0 border-r border-r-gray-200 data-[state=active]:border-r data-[state=active]:bg-transparent rounded-none"
            value="New Document.tc"
            asChild>
            <div>
              <IconFile className="size-4" />
              New Document.tc
              <span className="size-6"></span>
            </div>
          </TabsTrigger>
        )}
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab}
            className="text-sm font-normal gap-2 p-2 select-none min-w-32 justify-between h-full border-0 border-r border-r-gray-200 data-[state=active]:border-r data-[state=active]:bg-transparent rounded-none"
            value={tab}
            asChild>
            <div>
              <IconFile className="size-4" />
              {tab.split("/").at(-1)}
              <Button
                variant="ghost"
                size="icon"
                className={clsx("size-6", (tabs.length === 1 || tab !== currentTab) && "opacity-0 pointer-events-none")}
                onClick={(e) => {
                  e.stopPropagation()
                  closeTab(tab)
                }}>
                <IconX />
              </Button>
            </div>
          </TabsTrigger>
        ))}
        <Button variant="ghost" size="icon" className="size-8 ml-2" onClick={(e) => { }}>
          <IconPlus />
        </Button>
      </TabsList>
    </Tabs>
  )
}
