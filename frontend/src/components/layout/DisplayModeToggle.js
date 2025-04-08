"use client"

import { Edit, MessageSquare } from "lucide-react"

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

  // Disable chat button if chat is already the only view or if loading editor
  const isChatButtonDisabled = displayMode === DISPLAY_STATES.CHAT || isLoadingDocument
  // Disable editor button if editor is already the only view or if loading chat
  const isEditorButtonDisabled = displayMode === DISPLAY_STATES.EDITOR || isLoadingChat

  return (
    <div className="flex items-center gap-1">
      {/* Chat Button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onChatClick}
        disabled={isChatButtonDisabled}
        className={cn(
          "relative rounded-full w-9 h-9 border border-transparent transition-colors",
          isChatActive ? "bg-blue-100 border-blue-200" : "hover:bg-gray-100",
          isChatButtonDisabled && !isChatActive && "opacity-50 cursor-not-allowed",
        )}
        title={
          displayMode === DISPLAY_STATES.CHAT
            ? "Chat only view"
            : displayMode === DISPLAY_STATES.BOTH
              ? "Switch to Chat only"
              : "Show Chat"
        }>
        <MessageSquare className={cn("h-5 w-5 transition-colors", isChatActive ? "text-blue-600" : "text-gray-500")} />
      </Button>

      {/* 3-state Switch */}
      <div className="relative w-10 h-5 rounded-full bg-gray-200 flex items-center px-0.5">
        {/* Background Track Color - Always blue and full width */}
        <div
          className={cn(
            "absolute left-0.5 right-0.5 top-0.5 bottom-0.5 rounded-full bg-blue-500 transition-colors duration-200 ease-in-out",
          )}
        />
        {/* Thumb */}
        <div
          className={cn(
            "absolute w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ease-in-out",
            displayMode === DISPLAY_STATES.CHAT && "left-0.5",
            displayMode === DISPLAY_STATES.EDITOR && "right-0.5",
            displayMode === DISPLAY_STATES.BOTH && "left-1/2 -translate-x-1/2",
          )}
        />
      </div>

      {/* Editor Button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onEditorClick}
        disabled={isEditorButtonDisabled}
        className={cn(
          "relative rounded-full w-9 h-9 border border-transparent transition-colors",
          isEditorActive ? "bg-blue-100 border-blue-200" : "hover:bg-gray-100",
          isEditorButtonDisabled && !isEditorActive && "opacity-50 cursor-not-allowed",
        )}
        title={
          displayMode === DISPLAY_STATES.EDITOR
            ? "Editor only view"
            : displayMode === DISPLAY_STATES.BOTH
              ? "Switch to Editor only"
              : "Show Editor"
        }>
        <Edit className={cn("h-5 w-5 transition-colors", isEditorActive ? "text-blue-600" : "text-gray-500")} />
      </Button>
    </div>
  )
}
