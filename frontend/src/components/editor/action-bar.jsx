"use client"

import { ClipboardCheckIcon } from "metal-icons/24/outline"
import { SparklesIcon } from "metal-icons/24/solid"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useState } from "react"

export default function ActionBar({ showWorkflowButton, isWorkflowOpen, onWorkflowToggle }) {
  const [active, setActive] = useState(document.querySelector(".ProseMirror")?.dataset.showGenerated === "true")

  return (
    <div className="flex gap-2">
      <Button
        type="button"
        variant={active ? "default" : "outline"}
        className={cn(
          "font-bold",
          active
            ? "bg-gradient-to-r from-[#0061FD] from-5% to-[#89B6FF] to-[114%] [&_svg]:fill-white"
            : "[&_svg]:fill-blue-500",
        )}
        onClick={() => {
          const editor = document.querySelector(".ProseMirror")
          editor.dataset.showGenerated = !active
          setActive(!active)
        }}>
        <SparklesIcon />
        AI prompts
      </Button>

      {showWorkflowButton && (
        <Button
          type="button"
          variant={isWorkflowOpen ? "default" : "outline"}
          className={cn(
            "font-bold",
            isWorkflowOpen
              ? "bg-gradient-to-r from-[#0061FD] from-5% to-[#89B6FF] to-[114%] [&_svg]:fill-white"
              : "[&_svg]:fill-blue-500",
          )}
          onClick={onWorkflowToggle}>
          <ClipboardCheckIcon />
          Workflows
        </Button>
      )}
    </div>
  )
}
