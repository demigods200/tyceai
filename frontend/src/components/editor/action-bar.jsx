"use client"

import { useCurrentEditor } from "@tiptap/react"
import { SparklesIcon } from "metal-icons/24/solid"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export default function ActionBar() {
  const { editor } = useCurrentEditor()
  const active = editor.getAttributes("page").showGenerated

  return (
    <div>
      <Button
        type="button"
        variant={active ? "default" : "outline"}
        className={cn(
          "font-bold",
          active
            ? "bg-gradient-to-r from-[#0061FD] from-5% to-[#89B6FF] to-[114%] [&_svg]:fill-white"
            : "[&_svg]:fill-blue-500 [&_svg]:hover:fill-white",
        )}
        onClick={() => editor.commands.updateAttributes("page", { showGenerated: !active })}>
        <SparklesIcon />
        AI prompts
      </Button>
    </div>
  )
}
