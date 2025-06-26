import { useState } from "react"
import useTabs from "@/hooks/use-tabs"
import { IconFile, IconFolder } from "@tabler/icons-react"

import KnowledgeBaseSelector from "@/components/file-manager/knowledge-base-selector"
import { Button } from "../ui/button"

export default function BlankTab() {
  const [open, setOpen] = useState(false)
  const { openTab } = useTabs()

  return (
    <div className="h-full flex flex-col items-center justify-center z-50 gap-6">
      <Button
        className="flex-col w-xs h-30 text-xl [&_svg]:size-8 border border-transparent hover:border-gray-200"
        variant="secondary"
        onClick={() => openTab(undefined)}>
        <IconFile />
        New Document
      </Button>
      <Button
        className="flex-col w-xs h-30 text-xl [&_svg]:size-8 border border-transparent hover:border-gray-200"
        variant="secondary"
        onClick={() => setOpen(true)}>
        <IconFolder />
        Open from Tyce
      </Button>
      <KnowledgeBaseSelector
        open={open}
        onOpenChange={setOpen}
        onPick={async (selectedFiles) => {
          openTab(selectedFiles.at(0))
          setOpen(false)
        }}
      />
    </div>
  )
}
