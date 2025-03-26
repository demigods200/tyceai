"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useChat } from "@/hooks/use-chat"
import { S3Folder } from "@/services/s3Service"
import { Edit, MessageSquare } from "lucide-react"
import { generateSlug } from "random-word-slugs"

import ChatSection from "@/components/chat/ChatSection"
import Editor from "@/components/editor/Editor"
import { withSuspense } from "@/components/shared/withSuspense"
import { Button } from "@/components/ui/button"
import { TyceFile } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"

function ChatEditorPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const chatId = searchParams.get("chatId")
  const documentUrl = searchParams.get("documentUrl")
  const isEditorVisibleParam = searchParams.get("isEditorVisible")
  const isChatVisibleParam = searchParams.get("isChatVisible")
  const { sendMessage } = useChat(chatId)

  // State for visibility, defaulting to both visible
  const [isChatVisible, setIsChatVisible] = useState(isChatVisibleParam ? isChatVisibleParam === "true" : true)
  const [isEditorVisible, setIsEditorVisible] = useState(isEditorVisibleParam ? isEditorVisibleParam === "true" : true)
  const [splitPosition, setSplitPosition] = useState(50)
  const isDragging = useRef(false)

  // Ensure at least one component is visible which is Editor by default
  useEffect(() => {
    if (!isChatVisible && !isEditorVisible) {
      setIsEditorVisible(true)
    }
  }, [isChatVisible, isEditorVisible])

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
  }, [])

  useEffect(() => {
    if (!documentUrl) {
      // Redirect to a new document if no documentUrl is provided
      createNewDocument()
    }
  }, [documentUrl, createNewDocument])

  const createNewChat = useCallback(async () => {
    const response = await apiClient.post("/chat")
    const params = new URLSearchParams(searchParams.toString())
    // Update only the documentUrl parameter
    params.set("chatId", response.data.id)
    router.push(`/chat-editor?${params.toString()}`, { shallow: true })
  }, [])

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
    <div id="split-container" className="flex h-full">
      {isChatVisible && (
        <div className="relative" style={{ width: isEditorVisible ? `${splitPosition}%` : "100%" }}>
          {/* Chat view */}
          <div className="absolute top-4 right-4 flex gap-2 z-10">
            {isEditorVisible ? (
              <Button variant="outline" size="icon" title="Full Chat View" onClick={() => setIsEditorVisible(false)}>
                <MessageSquare className="h-5 w-5" />
              </Button>
            ) : (
              <Button
                variant="outline"
                size="icon"
                title="Switch to Editor"
                onClick={() => {
                  setIsEditorVisible(true)
                }}>
                <Edit className="h-5 w-5" />
              </Button>
            )}
          </div>

          {chatId ? (
            <ChatSection
              chatId={chatId}
              containerClassName="h-full"
              onSendMessage={sendMessage}
              setEditorVisible={setIsEditorVisible}
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-muted-foreground text-lg">Creating chat session...</p>
            </div>
          )}
        </div>
      )}

      {isChatVisible && isEditorVisible && (
        <div
          className="w-1 bg-gray-200 hover:bg-gray-300 cursor-col-resize active:bg-gray-400 transition-colors"
          onMouseDown={handleMouseDown}
        />
      )}

      {isEditorVisible && (
        <div
          style={{ width: isChatVisible ? `${100 - splitPosition}%` : "100%" }}
          className="h-full bg-neutral-100 dark:bg-gray-900 flex flex-col px-10 pt-10 relative">
          {/* Editor view buttons */}
          <div className="absolute top-4 left-4 flex gap-2 z-10">
            {isChatVisible ? (
              <Button variant="outline" size="icon" title="Full Editor View" onClick={() => setIsChatVisible(false)}>
                <Edit className="h-5 w-5" />
              </Button>
            ) : (
              <Button
                variant="outline"
                size="icon"
                title="Switch to Chat"
                onClick={() => {
                  setIsChatVisible(true)
                }}>
                <MessageSquare className="h-5 w-5" />
              </Button>
            )}
          </div>

          <Editor documentUrl={documentUrl} isChatOpen={isChatVisible} createNewDocument={createNewDocument} />
        </div>
      )}
    </div>
  )
}

export default withSuspense(ChatEditorPage)
