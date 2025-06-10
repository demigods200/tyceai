import { useRef, useState } from "react"
import { ChatMessage } from "@/types/chat"
import { fetchEventSource } from "@microsoft/fetch-event-source"
import * as Sentry from "@sentry/nextjs"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { useQueryClient } from "@tanstack/react-query"

import { applyPatch } from "@/lib/jsonpatch"

export function useChat() {
  const [isLoading, setLoading] = useState(false)
  const queryClient = useQueryClient()
  const controller = useRef(new AbortController())

  // apply json patch on current query data of chat messages
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function patchMessage(id: string, patches: any[]) {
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

  function addError(chatId: string, code: number, message: string) {
    // Instead of updating the user message, add a new error message
    queryClient.setQueryData<ChatMessage[]>(["chat", chatId], (old = []) =>
      old.concat({
        id: crypto.randomUUID(),
        role: "error",
        error_code: code,
        error_message: message,
        content: "",
      }),
    )
  }

  function stopGeneration() {
    setLoading(false)
    controller.current.abort()
  }

  const sendMessage = async (
    chatId: string,
    message: ChatMessage,
    toolChoice: "auto" | "none" | "edit" | "search" = "auto",
  ) => {
    setLoading(true)
    controller.current = new AbortController()

    // Cancel the query so it doesn't overwrite the data
    await queryClient.cancelQueries({ queryKey: ["chat", chatId] })
    // Add the user message to the conversation history
    queryClient.setQueryData<ChatMessage[]>(["chat", chatId], (old = []) => old.concat(message))
    setTimeout(() => {
      const userNodes = document.querySelectorAll("[data-type='user']")
      const lastUserNode = userNodes.item(userNodes.length - 1)
      if (lastUserNode) {
        lastUserNode.scrollIntoView({ block: "start" })
      }
    })

    const supabase = createClientComponentClient()
    const session = await supabase.auth.getSession()
    if (!session.data.session) {
      throw Error("Can't find user session. Please login again.")
    }

    const url = new URL(`${process.env.NEXT_PUBLIC_API_URL}/chat/${chatId}/send`)
    url.searchParams.set("tool_choice", toolChoice)

    // Default EventSource API doesn't allow making POST requests
    // We use fetchEventSource to make post request to event source
    await fetchEventSource(url.toString(), {
      method: "POST",
      body: JSON.stringify(message),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.data.session.access_token}`,
      },
      async onopen(response) {
        Sentry.captureEvent({ message: "opening sse streaming" })
        Sentry.captureEvent({ message: `currently controller is ${controller.current.signal.aborted ? "aborted" : "not aborted"}` })

        if (controller.current.signal.aborted) {
          stopGeneration()
        }

        const contentType = response.headers.get("content-type")
        if (response.ok && !contentType?.startsWith("text/event-stream")) {
          throw new Error(`Expected content-type to be text/event-stream, Actual: ${contentType}`)
        }

        if (response.status === 402) {
          const data = await response.json()
          addError(chatId, response.status, data.detail)
        }

        if (!response.ok) {
          stopGeneration()
        }
      },
      onmessage(message) {
        Sentry.captureEvent({ message: "got message from sse stream" })
        Sentry.captureEvent({ message: message.data })
        if (message.event === "delta") {
          const patches = JSON.parse(message.data)
          queryClient.setQueryData<ChatMessage[]>(["chat", chatId], patchMessage(message.id, patches))
        }
        if (message.event === "error") {
          const error: { status: number; message: string } = JSON.parse(message.data)
          addError(chatId, error.status, "Something went wrong while generating your response. Try again.")
        }
      },
      onerror(err) {
        Sentry.captureEvent({ message: err })
        Sentry.captureException(err)

        addError(chatId, -0, "There was an error with your request. Try again.")
        throw err
      },
      onclose() {
        Sentry.captureEvent({ message: "closing sse stream" })
        stopGeneration()
        Sentry.captureEvent({ message: `currently controller is ${controller.current.signal.aborted ? "aborted" : "not aborted"}` })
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
