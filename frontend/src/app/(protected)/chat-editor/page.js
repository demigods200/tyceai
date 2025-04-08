"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { S3Folder, uploadToKnowledgeBase } from "@/services/s3Service"
import { AlertTriangle, Edit, MessageSquare } from "lucide-react"
import { generateSlug } from "random-word-slugs"

import ChatSection from "@/components/chat/ChatSection"
import Editor from "@/components/editor/Editor"
import { withSuspense } from "@/components/shared/withSuspense"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { TyceFile } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"
import { cn } from "@/lib/utils"

const DISPLAY_STATES = {
  CHAT: "chat",
  EDITOR: "editor",
  BOTH: "both",
}

function getEmptyDocumentContent() {
  return {
    type: "doc",
    content: [
      {
        type: "page",
        attrs: {
          marginTop: 96,
          marginBottom: 96,
          marginLeft: 96,
          marginRight: 96,
        },
        content: [
          {
            type: "paragraph",
            attrs: {},
            content: [{ type: "text", text: "Get Started with Tyce" }],
          },
        ],
      },
    ],
  }
}

function ChatEditorPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const chatId = searchParams.get("chatId")
  const documentUrl = searchParams.get("documentUrl")

  const [displayMode, setDisplayMode] = useState(() => {
    if (chatId && documentUrl) return DISPLAY_STATES.BOTH
    if (chatId) return DISPLAY_STATES.CHAT
    if (documentUrl) return DISPLAY_STATES.EDITOR
    return DISPLAY_STATES.EDITOR
  })

  const [splitPosition, setSplitPosition] = useState(50)
  const isDragging = useRef(false)

  const [isCreatingDocument, setIsCreatingDocument] = useState(false)
  const [documentCreationError, setDocumentCreationError] = useState(null)
  const [isCreatingChat, setIsCreatingChat] = useState(false)
  const [chatCreationError, setChatCreationError] = useState(null)

  // --- Creation Functions ---
  const createNewDocument = useCallback(async () => {
    if (isCreatingDocument || documentUrl) return
    setIsCreatingDocument(true)
    setDocumentCreationError(null)
    console.log("Attempting to create new document...")

    try {
      const slug = generateSlug(2, {
        format: "Title",
        partsOfSpeech: ["adjective", "noun"],
        categories: {
          adjective: ["appearance", "color", "condition", "personality", "size"],
          noun: ["animals", "business", "food", "place", "technology", "thing"],
        },
      })

      const newDocumentName = `New ${slug}.${TyceFile.Document}`
      const newDocumentKey = `${S3Folder.DOCUMENTS}/${newDocumentName}`
      const emptyContentString = JSON.stringify(getEmptyDocumentContent())
      const file = new File([emptyContentString], newDocumentName, { type: "application/json" })

      await uploadToKnowledgeBase(file, S3Folder.DOCUMENTS)
      console.log(`Successfully created initial empty document: ${newDocumentKey}`)

      const params = new URLSearchParams(searchParams.toString())
      params.set("documentUrl", newDocumentKey)
      router.replace(`/chat-editor?${params.toString()}`, { shallow: true })
      console.log("Set documentUrl in search params:", params.toString())
    } catch (error) {
      console.error("Failed to create new document:", error)
      setDocumentCreationError("Could not create a new document. Please try again later.")
    } finally {
      setIsCreatingDocument(false)
    }
  }, [searchParams, router, documentUrl, isCreatingDocument])

  const createNewChat = useCallback(async () => {
    if (isCreatingChat || chatId) return
    setIsCreatingChat(true)
    setChatCreationError(null)
    console.log("Attempting to create new chat...")

    try {
      const response = await apiClient.post("/chat")
      const newChatId = response.data.id
      console.log(`Successfully created new chat: ${newChatId}`)

      const params = new URLSearchParams(searchParams.toString())
      params.set("chatId", newChatId)
      router.replace(`/chat-editor?${params.toString()}`, { shallow: true })
      console.log("Set chatId in search params:", params.toString())
    } catch (error) {
      console.error("Failed to create new chat:", error)
      setChatCreationError("Could not create a new chat session. Please try again.")
    } finally {
      setIsCreatingChat(false)
    }
  }, [router, searchParams, chatId, isCreatingChat])

  useEffect(() => {
    if (!chatId && !documentUrl) {
      console.log("Initial load: No params found, creating document.")
      createNewDocument()
    }
  }, [chatId, documentUrl, createNewDocument])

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

  const showChat = displayMode === DISPLAY_STATES.CHAT || displayMode === DISPLAY_STATES.BOTH
  const showEditor = displayMode === DISPLAY_STATES.EDITOR || displayMode === DISPLAY_STATES.BOTH

  const handleChatButtonClick = () => {
    if (displayMode === DISPLAY_STATES.EDITOR) {
      setDisplayMode(DISPLAY_STATES.BOTH)
      if (!chatId) createNewChat()
    } else if (displayMode === DISPLAY_STATES.BOTH) {
      setDisplayMode(DISPLAY_STATES.CHAT)
    }
  }

  const handleEditorButtonClick = () => {
    if (displayMode === DISPLAY_STATES.CHAT) {
      setDisplayMode(DISPLAY_STATES.BOTH)
      if (!documentUrl) createNewDocument()
    } else if (displayMode === DISPLAY_STATES.BOTH) {
      setDisplayMode(DISPLAY_STATES.EDITOR)
    }
  }

  const isLoadingChat = isCreatingChat && !chatId && !chatCreationError
  const isLoadingDocument = isCreatingDocument && !documentUrl && !documentCreationError

  return (
    <div className="flex flex-col h-screen">
      {/* Header with Toggle Buttons */}
      <div className="flex items-center bg-gray-50 h-14 border border-gray-200 backdrop-blur px-4 flex-shrink-0">
        <div className="w-full flex items-center justify-end">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              title={
                displayMode === DISPLAY_STATES.CHAT
                  ? "Chat only view"
                  : displayMode === DISPLAY_STATES.BOTH
                    ? "Switch to Chat only"
                    : "Show Chat"
              }
              onClick={handleChatButtonClick}
              className={cn("border", showChat && "bg-gray-200 dark:bg-gray-700")}
              disabled={displayMode === DISPLAY_STATES.CHAT}>
              <MessageSquare className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title={
                displayMode === DISPLAY_STATES.EDITOR
                  ? "Editor only view"
                  : displayMode === DISPLAY_STATES.BOTH
                    ? "Switch to Editor only"
                    : "Show Editor"
              }
              onClick={handleEditorButtonClick}
              className={cn("border", showEditor && "bg-gray-200 dark:bg-gray-700")}
              disabled={displayMode === DISPLAY_STATES.EDITOR}>
              <Edit className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>

      <div id="split-container" className="flex flex-grow overflow-hidden">
        {/* Chat Section */}
        {showChat && (
          <div
            className="relative overflow-hidden h-full"
            style={{ width: displayMode === DISPLAY_STATES.BOTH ? `${splitPosition}%` : "100%" }}>
            {chatId ? (
              <ChatSection key={chatId} containerClassName="h-full" documentUrl={documentUrl} />
            ) : chatCreationError ? (
              <div className="flex items-center justify-center h-full flex-col gap-2 text-red-600">
                <AlertTriangle className="h-10 w-10" />
                <p className="text-lg text-center max-w-sm">{chatCreationError}</p>
              </div>
            ) : isLoadingChat ? (
              <div className="flex items-center justify-center h-full">
                {" "}
                <Spinner size={50} />{" "}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground text-lg">Initializing chat...</p>
              </div>
            )}
          </div>
        )}

        {/* Resizer */}
        {displayMode === DISPLAY_STATES.BOTH && (
          <div
            className="w-1 bg-gray-200 hover:bg-gray-300 cursor-col-resize active:bg-gray-400 transition-colors flex-shrink-0"
            onMouseDown={handleMouseDown}
          />
        )}

        {/* Editor Section */}
        {showEditor && (
          <div
            className="h-full bg-neutral-100 dark:bg-gray-900 flex flex-col relative"
            style={{ width: displayMode === DISPLAY_STATES.BOTH ? `${100 - splitPosition}%` : "100%" }}>
            {documentUrl ? (
              <Editor key={documentUrl} documentUrl={documentUrl} isChatOpen={showChat} />
            ) : documentCreationError ? (
              <div className="flex items-center justify-center h-full flex-col gap-2 text-red-600">
                <AlertTriangle className="h-10 w-10" />
                <p className="text-lg text-center max-w-sm">{documentCreationError}</p>
              </div>
            ) : isLoadingDocument ? (
              <div className="flex items-center justify-center h-full flex-col gap-2">
                <Spinner size={50} />
                <p className="text-muted-foreground text-lg">Creating new document...</p>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground text-lg">Initializing editor...</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default withSuspense(ChatEditorPage)
