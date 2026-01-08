import { useRef, useState } from "react"
import { ModelProviderError, PaymentError } from "@/errors/chat-errors"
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

  const trimChatUptoMessage = async (chatId: string, messageId: string) => {
    // Trim the chat up to the message inclusive

    // Cancel the query so it doesn't overwrite the data
    await queryClient.cancelQueries({ queryKey: ["chat", chatId] })

    // Update the message cache with edited content FIRST (before any UI changes)
    queryClient.setQueryData<ModelMessage[]>(["chat", chatId], (oldMessages = []) => {
      const editedMessageIndex = oldMessages.findIndex((msg) => msg.id === messageId)
      if (editedMessageIndex === -1) {
        console.warn(`Message with ID ${messageId} not found in cache`)
        return oldMessages
      }
      return oldMessages.slice(0, editedMessageIndex)
    })
  }

  function stopGeneration() {
    setLoading(false)
    controller.current.abort()
  }

  const sendMessage = async (chatId: string, message: UserMessage, mode: AgentMode, messageId?: string) => {
    setLoading(true)
    controller.current = new AbortController()

    if (messageId) {
      await trimChatUptoMessage(chatId, messageId)
    }

    // Cancel the query so it doesn't overwrite the data
    await queryClient.cancelQueries({ queryKey: ["chat", chatId] })
    const userMessageId = messageId ?? crypto.randomUUID()

    // Add the user message to the conversation history
    queryClient.setQueryData<ModelMessage[]>(["chat", chatId], (old = []) =>
      old.concat({
        ...message,
        id: userMessageId,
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
    for (const choice of message.toolset_choice || []) {
      url.searchParams.append("toolset_choice", choice)
    }

    // Default EventSource API doesn't allow making POST requests
    // We use fetchEventSource to make post request to event source
    await streamChat(chatId, { ...message, id: userMessageId }, url)
  }

  const streamChat = async (chatId: string, body: UserMessage, url: URL) => {
    const supabase = createClient()
    const session = await supabase.auth.getSession()
    if (!session.data.session) {
      console.log("Can't find user session. Redirecting back to login page.")
      return navigate("/signin")
    }

    await fetchEventSource(url.toString(), {
      method: "POST",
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
          stopGeneration()
          return
        }

        if (!response.ok) {
          // Parse error details from response if available
          let errorMessage = "There was an error processing your request. Please try again."
          const errorData = await response.json()
          if (errorData?.detail) {
            errorMessage = errorData.detail
          } else if (errorData?.message) {
            errorMessage = errorData.message
          }
          addError(chatId, new Error(errorMessage))
          stopGeneration()
        }
      },
      onmessage(message) {
        if (message.event === "delta") {
          const patches = JSON.parse(message.data)
          queryClient.setQueryData<ChatMessage[]>(["chat", chatId], patchMessage(message.id, patches))
        }
        if (message.event === "error") {
          console.log("Received error event from backend:", message.data)
          let errorData
          let errorMessage = "Something went wrong while generating your response. Try again."
          try {
            errorData = JSON.parse(message.data)
            // Extract error message from backend response
            if (errorData?.message) {
              errorMessage = errorData.message
            } else if (errorData?.error) {
              errorMessage = errorData.error
            } else if (typeof errorData === "string") {
              errorMessage = errorData
            }
          } catch (e) {
            console.error("Failed to parse error data:", e, "Raw data:", message.data)
            // If parsing fails, use the raw data as error message
            errorMessage = message.data || errorMessage
          }
          console.log("Final error message:", errorMessage)

          // Check if this is a model provider error
          // Model provider errors have format: "{provider_name} had errors. Try Again or Switch to a different model."
          const isModelProviderError =
            errorMessage.includes("had errors") &&
            (errorMessage.includes("Switch to a different model") || errorMessage.includes("Try Again"))

          console.log("Is model provider error:", isModelProviderError, "Error message:", errorMessage)

          const error = isModelProviderError ? new ModelProviderError(errorMessage) : new Error(errorMessage)
          console.log(
            "Error type:",
            error.constructor.name,
            "Is ModelProviderError:",
            error instanceof ModelProviderError,
          )
          Sentry.captureException(error)
          addError(chatId, error)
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
    isLoading,
    sendMessage,
    stopGeneration,
  }
}
