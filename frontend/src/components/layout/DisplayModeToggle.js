"use client"

import { IconFile, IconMessage } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const DISPLAY_STATES = {
  CHAT: "chat",
  EDITOR: "editor",
  BOTH: "both",
}

export function DisplayModeToggle({ displayMode, onChatClick, onEditorClick, isLoadingChat, isLoadingDocument }) {
  const isChatActive = displayMode === DISPLAY_STATES.CHAT || displayMode === DISPLAY_STATES.BOTH
  const isEditorActive = displayMode === DISPLAY_STATES.EDITOR || displayMode === DISPLAY_STATES.BOTH

  return (
    <div className="flex items-center gap-x-2">
      {/* Editor Button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onEditorClick}
        disabled={isLoadingChat}
        className={cn(
          "relative rounded-full w-9 h-9 transition-colors transition-opacity",
          isEditorActive
            ? isChatActive
              ? "bg-blue-500 hover:bg-blue-600"
              : " bg-blue-500 hover:bg-blue-500 cursor-default"
            : "bg-blue-100 hover:bg-blue-200",
          isLoadingChat && "opacity-50 cursor-not-allowed",
        )}
        title={
          displayMode === DISPLAY_STATES.EDITOR
            ? "Editor only view"
            : displayMode === DISPLAY_STATES.BOTH
              ? "Switch to Editor only"
              : "Show Editor"
        }>
        <IconFile className={cn("h-5 w-5 transition-colors", isEditorActive ? "text-white" : "text-blue-600")} />
      </Button>

      {/* Chat Button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onChatClick}
        disabled={isLoadingDocument}
        className={cn(
          "relative rounded-full w-9 h-9 transition-colors transition-opacity",
          isChatActive
            ? isEditorActive
              ? "bg-blue-500 hover:bg-blue-600"
              : " bg-blue-500 hover:bg-blue-500 cursor-default"
            : "bg-blue-100 hover:bg-blue-200",
          isLoadingDocument && "opacity-50 cursor-not-allowed",
        )}
        title={
          displayMode === DISPLAY_STATES.CHAT
            ? "Chat only view"
            : displayMode === DISPLAY_STATES.BOTH
              ? "Switch to Chat only"
              : "Show Chat"
        }>
        <IconMessage className={cn("h-5 w-5 transition-colors", isChatActive ? "text-white" : "text-blue-600")} />
      </Button>
    </div>
  )
}
