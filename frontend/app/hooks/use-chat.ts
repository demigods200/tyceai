import { useRef, useState } from "react"
import { PaymentError } from "@/errors/chat-errors"
import type { AgentMode, AgentTool, ChatMessage, UserMessage } from "@/types/chat"
import { fetchEventSource } from "@microsoft/fetch-event-source"
import * as Sentry from "@sentry/react-router"
import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router"

import type { ModelMessage } from "@/components/chat/pydantic-message/types"
import { applyPatch } from "@/lib/jsonpatch"
import { createClient } from "@/lib/supabase/client"

export function useChat() {
  const [isLoading, setLoading] = useState(false)
  const queryClient = useQueryClient()
  const controller = useRef(new AbortController())
  const navigate = useNavigate()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function patchMessage(id: string, patches: any[]) {
    // apply json patch on current query data of chat messages
    return (oldMessages: ChatMessage[] = []) => {
      const exists = oldMessages.find((message) => message.id === id)
      const updatedMessage = applyPatch(exists ?? {}, patches).doc as ChatMessage
      if (exists) {
        return oldMessages.map((message) => (message.id === id ? updatedMessage : message))
      } else {
        return [...oldMessages, updatedMessage]
      }
    }
  }

  function addError(chatId: string, error: Error) {
    // Instead of updating the user message, add a new error message
    queryClient.setQueryData<ModelMessage[]>(["chat", chatId], (old = []) =>
      old.concat({
        id: crypto.randomUUID(),
        kind: "request",
        parts: [
          {
            part_kind: "error",
            timestamp: Date.now(),
            content: error,
          },
        ],
      }),
    )
  }

  function stopGeneration() {
    setLoading(false)
    controller.current.abort()
  }

  const sendMessage = async (chatId: string, message: UserMessage, mode: AgentMode, toolChoices: Array<AgentTool>) => {
    setLoading(true)
    controller.current = new AbortController()

    // Cancel the query so it doesn't overwrite the data
    await queryClient.cancelQueries({ queryKey: ["chat", chatId] })
    const messageId = crypto.randomUUID()

    // Add the user message to the conversation history
    queryClient.setQueryData<ModelMessage[]>(["chat", chatId], (old = []) =>
      old.concat({
        ...message,
        id: messageId,
        kind: "request",
        parts: [
          {
            part_kind: "user-prompt",
            timestamp: Date.now(),
            content: message.content,
          },
        ],
      }),
    )
    setTimeout(() => {
      const userNodes = document.querySelectorAll("[data-type='user']")
      const lastUserNode = userNodes.item(userNodes.length - 1)
      if (lastUserNode) {
        lastUserNode.scrollIntoView({ block: "start" })
      }
    })

    const url = new URL(`${import.meta.env.VITE_API_URL}/chat/${chatId}/send`)
    url.searchParams.set("mode", mode)
    for (const choice of toolChoices) {
      url.searchParams.append("toolset_choice", choice)
    }

    // Default EventSource API doesn't allow making POST requests
    // We use fetchEventSource to make post request to event source
    await streamChat(chatId, { ...message, id: messageId }, url, "POST")
  }

  const editMessage = async (chatId: string, messageId: string, content: string) => {
    // Cancel the query so it doesn't overwrite the data
    await queryClient.cancelQueries({ queryKey: ["chat", chatId] })

    // Update the message cache with edited content FIRST (before any UI changes)
    queryClient.setQueryData<ModelMessage[]>(["chat", chatId], (oldMessages = []) => {
      const editedMessageIndex = oldMessages.findIndex((msg) => msg.id === messageId)
      if (editedMessageIndex === -1) {
        console.warn(`Message with ID ${messageId} not found in cache`)
        return oldMessages
      }

      // Keep messages up to the edited one, then append the edited message with new content
      const messagesBeforeEdit = oldMessages.slice(0, editedMessageIndex)
      const originalMessage = oldMessages[editedMessageIndex]

      const firstPart = originalMessage.parts[0]
      const originalContent = firstPart && "content" in firstPart ? firstPart.content : "No content"
      console.log("Editing message:", { messageId, originalContent, newContent: content })

      const editedMessage = {
        ...originalMessage,
        parts: originalMessage.parts.map((part) => {
          if (part.part_kind === "user-prompt") {
            return {
              ...part,
              content: content,
              timestamp: Date.now(),
            }
          }
          return part
        }),
      } as ModelMessage

      const newMessages = [...messagesBeforeEdit, editedMessage]
      console.log("Updated cache with new messages:", newMessages.length, "messages")
      return newMessages
    })

    setLoading(true)
    controller.current = new AbortController()

    setTimeout(() => {
      const userNodes = document.querySelectorAll("[data-type='user']")
      const lastUserNode = userNodes.item(userNodes.length - 1)
      if (lastUserNode) {
        lastUserNode.scrollIntoView({ block: "start" })
      }
    })

    const url = new URL(`${import.meta.env.VITE_API_URL}/chat/${chatId}/${messageId}`)

    await streamChat(chatId, { content }, url, "PUT")
  }

  const streamChat = async (chatId: string, body: any, url: URL, method: string) => {
    const supabase = createClient()
    const session = await supabase.auth.getSession()
    if (!session.data.session) {
      console.log("Can't find user session. Redirecting back to login page.")
      return navigate("/signin")
    }

    await fetchEventSource(url.toString(), {
      method: method,
      body: JSON.stringify(body),
      openWhenHidden: true,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.data.session.access_token}`,
      },
      async onopen(response) {
        if (controller.current.signal.aborted) {
          stopGeneration()
        }

        const contentType = response.headers.get("content-type")
        if (response.ok && !contentType?.startsWith("text/event-stream")) {
          throw new Error(`Expected content-type to be text/event-stream, Actual: ${contentType}`)
        }

        if (response.status === 402) {
          addError(chatId, new PaymentError())
        }

        if (!response.ok) {
          stopGeneration()
        }
      },
      onmessage(message) {
        if (message.event === "delta") {
          const patches = JSON.parse(message.data)
          queryClient.setQueryData<ChatMessage[]>(["chat", chatId], patchMessage(message.id, patches))
        }
        if (message.event === "error") {
          let error
          try {
            error = JSON.parse(message.data)
          } catch {
            error = new Error(message.data)
          }
          Sentry.captureException(error)
          addError(chatId, new Error("Something went wrong while generating your response. Try again."))
        }
      },
      onerror(err) {
        Sentry.captureException(err)
        addError(chatId, new Error("There was an error with your request. Try again."))
        stopGeneration()
        throw err
      },
      onclose() {
        stopGeneration()
        const currentChatList = queryClient.getQueryData<ChatMessage[]>([
          "chat",
          "list",
          { limit: 100, sortBy: "created_at", order: "desc" },
        ])
        if (currentChatList?.at(0)?.id !== chatId) {
          queryClient.invalidateQueries({ queryKey: ["chat", "list"] })
        }
      },
      signal: controller.current.signal,
    })
  }

  return {
    editMessage,
    isLoading,
    sendMessage,
    stopGeneration,
  }
}
