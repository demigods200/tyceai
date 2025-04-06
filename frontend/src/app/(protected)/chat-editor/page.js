"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { S3Folder } from "@/services/s3Service"
import { Edit, MessageSquare } from "lucide-react"
import { generateSlug } from "random-word-slugs"

import ChatSection from "@/components/chat/ChatSection"
import Editor from "@/components/editor/Editor"
import { withSuspense } from "@/components/shared/withSuspense"
import { Button } from "@/components/ui/button"
import { TyceFile } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"
import { cn } from "@/lib/utils"

function ChatEditorPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const chatId = searchParams.get("chatId")
  const documentUrl = searchParams.get("documentUrl")
  const isEditorVisibleParam = searchParams.get("isEditorVisible")
  const isChatVisibleParam = searchParams.get("isChatVisible")

  // State for visibility, defaulting to both visible
  const [isChatVisible, setIsChatVisible] = useState(isChatVisibleParam ? isChatVisibleParam === "true" : true)
  const [isEditorVisible, setIsEditorVisible] = useState(isEditorVisibleParam ? isEditorVisibleParam === "true" : true)
  const [splitPosition, setSplitPosition] = useState(50)
  const isDragging = useRef(false)

  const createNewDocument = useCallback(() => {
    const slug = generateSlug(2, {
      format: "Title",
      partsOfSpeech: ["adjective", "noun"],
      categories: {
        adjective: ["appearance", "color", "condition", "personality", "size"],
        noun: ["animals", "business", "food", "place", "technology", "thing"],
      },
    })

    const newDocumentName = `Untitled ${slug}.${TyceFile.Document}`
    const newDocumentUrl = `${S3Folder.DOCUMENTS}/${newDocumentName}`

    const params = new URLSearchParams(searchParams.toString())
    params.set("documentUrl", newDocumentUrl)
    // Use router.replace with shallow routing to update URL without full page reload
    router.replace(`/chat-editor?${params.toString()}`, { shallow: true })
    return false
  }, [searchParams, router])

  useEffect(() => {
    if (!documentUrl) {
      // Redirect to a new document if no documentUrl is provided
      createNewDocument()
    }
  }, [documentUrl, chatId, createNewDocument])

  const createNewChat = useCallback(async () => {
    const response = await apiClient.post("/chat")
    const params = new URLSearchParams(searchParams.toString())
    // Update only the documentUrl parameter
    params.set("chatId", response.data.id)
    router.push(`/chat-editor?${params.toString()}`, { shallow: true })
  }, [router, searchParams])

  useEffect(() => {
    if (isChatVisible && !chatId) {
      createNewChat()
    }
  }, [isChatVisible, chatId, createNewChat])

  // Handle mouse events for resizing
  const handleMouseDown = (e) => {
    isDragging.current = true
    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
  }

  const handleMouseMove = (e) => {
    if (!isDragging.current) return

    const container = document.getElementById("split-container")
    if (!container) return

    const containerRect = container.getBoundingClientRect()
    const newPosition = ((e.clientX - containerRect.left) / containerRect.width) * 100

    // Limit the position between 30% and 70%
    const limitedPosition = Math.min(Math.max(newPosition, 30), 70)
    setSplitPosition(limitedPosition)
  }

  const handleMouseUp = () => {
    isDragging.current = false
    document.removeEventListener("mousemove", handleMouseMove)
    document.removeEventListener("mouseup", handleMouseUp)
  }

  return (
    <div className="flex flex-col h-screen">
      <div className="flex items-center bg-gray-50 h-14 border border-gray-200 backdrop-blur px-4 flex-shrink-0">
        <div className="w-full flex items-center justify-end">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              title={isChatVisible ? "Hide Chat" : "Show Chat"}
              onClick={() => setIsChatVisible(!isChatVisible)}
              className={cn("border", isChatVisible && "bg-gray-200 dark:bg-gray-700")}
              disabled={isChatVisible && !isEditorVisible}>
              <MessageSquare className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title={isEditorVisible ? "Hide Editor" : "Show Editor"}
              onClick={() => setIsEditorVisible(!isEditorVisible)}
              className={cn("border", isEditorVisible && "bg-gray-200 dark:bg-gray-700")}
              disabled={isEditorVisible && !isChatVisible}>
              <Edit className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>

      <div id="split-container" className="flex flex-grow overflow-hidden">
        {isChatVisible && (
          <div
            className="relative overflow-hidden h-full"
            style={{ width: isEditorVisible ? `${splitPosition}%` : "100%" }}>
            {chatId ? (
              <ChatSection containerClassName="h-full" />
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground text-lg">Creating chat session...</p>
              </div>
            )}
          </div>
        )}

        {isChatVisible && isEditorVisible && (
          <div
            className="w-1 bg-gray-200 hover:bg-gray-300 cursor-col-resize active:bg-gray-400 transition-colors flex-shrink-0"
            onMouseDown={handleMouseDown}
          />
        )}

        {isEditorVisible && (
          <div
            style={{ width: isChatVisible ? `${100 - splitPosition}%` : "100%" }}
            className="h-full bg-neutral-100 dark:bg-gray-900 flex flex-col relative">
            <Editor documentUrl={documentUrl} isChatOpen={isChatVisible} createNewDocument={createNewDocument} />
          </div>
        )}
      </div>
    </div>
  )
}

export default withSuspense(ChatEditorPage)
