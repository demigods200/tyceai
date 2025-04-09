"use client"

import { ClipboardCheckIcon } from "metal-icons/24/outline"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export default function ActionBar({ showWorkflowButton, isWorkflowOpen, onWorkflowToggle }) {
  return (
    <div className="flex gap-2 px-4">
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
