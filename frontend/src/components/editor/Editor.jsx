"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
import useTabs from "@/hooks/use-tabs"
import { IconCircleX } from "@tabler/icons-react"

import { Button } from "../ui/button"
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs"
import AIEditNavigation from "./AIEditNavigation"
import TiptapEditor from "./TiptapEditor"

export default function Editor() {
  const searchParams = useSearchParams()
  const documentUrl = searchParams.get("documentUrl")
  const { tabs, currentTab, closeTab, switchTab } = useTabs()

  // Clear global editor content state when component unmounts
  useEffect(() => {
    return () => {
      useEditorStore.getState().clearState()
    }
  }, [])

  const menuActions = <div className="flex items-center"></div>

  const fileName = documentUrl?.split("/").pop().split(".")[0]

  return (
    <div className="flex flex-col h-full relative editor">
      <Tabs value={currentTab} onValueChange={switchTab}>
        <TabsList>
          {tabs.map((tab) => (
            <TabsTrigger key={tab} className="text-sm gap-2 py-1 mt-1 ml-1 select-none min-w-32 justify-between" value={tab} asChild>
              <div>
                {tab.split("/").at(-1)}
                {tabs.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-4"
                    onClick={(e) => {
                      e.stopPropagation()
                      closeTab(tab)
                    }}>
                    <IconCircleX />
                  </Button>
                )}
              </div>
            </TabsTrigger>
          ))}
        </TabsList>
        <TiptapEditor fileName={fileName} menuActions={menuActions}>
          {/* <DevTools /> */}
        </TiptapEditor>
        <AIEditNavigation />
      </Tabs>
    </div>
  )
}
