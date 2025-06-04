import { useState } from "react"
import { ChatMessage } from "@/types/chat"
import * as Sentry from "@sentry/nextjs"
import { useQueryClient } from "@tanstack/react-query"

import apiClient from "@/lib/ky"
import { throttle } from "@/lib/utils"

export function useChat() {
  const [isLoading, setLoading] = useState(false)
  const queryClient = useQueryClient()

  // upserts current query data of chat messages
  function upsertMessage(newMessage: ChatMessage) {
    return (oldMessages: ChatMessage[]) => {
      const exists = oldMessages.find((message) => message.id === newMessage.id)
      if (exists) {
        return oldMessages.map((message) => (message.id === newMessage.id ? newMessage : message))
      } else {
        return [...oldMessages, newMessage]
      }
    }
  }

  const sendMessage = async (
    chatId: string,
    message: ChatMessage,
    toolChoice: "auto" | "none" | "edit" | "search" = "auto",
  ) => {
    setLoading(true)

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

    const throttledFn = throttle((message: ChatMessage) => {
      queryClient.setQueryData<ChatMessage[]>(["chat", chatId], upsertMessage(message))
    })

    try {
      const response = await apiClient.post(`chat/${chatId}/send`, {
        json: message,
        searchParams: {
          tool_choice: toolChoice,
        },
        timeout: 100000,
      })
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      const DELIMITER = "#$%TYCE%$#"
      let failedChunk = ""
      let lastMessage = undefined

      while (true) {
        const { done, value } = await reader.read()
        if (done || !value) {
          break
        }
        const decodedValue = failedChunk + decoder.decode(value).trim()
        for (let chunk of decodedValue.split(DELIMITER)) {
          if (!chunk.trim()) {
            continue
          }

          try {
            const parsedMessage = JSON.parse(chunk)
            failedChunk = ""
            for (const message of parsedMessage) {
              if (toolChoice === "edit") {
                lastMessage = message
                throttledFn(message)
              } else {
                queryClient.setQueryData<ChatMessage[]>(["chat", chatId], upsertMessage(message))
              }
            }
          } catch (e) {
            failedChunk += chunk
          }
        }
      }
      if (toolChoice === "edit") {
        queryClient.setQueryData<ChatMessage[]>(["chat", chatId], upsertMessage(lastMessage))
      }
      // update the recent chats list in the Sidebar after first assistant message
      const cachedMessages = queryClient.getQueryData<ChatMessage[]>(["chat", chatId])
      const messageCount = cachedMessages?.length ?? 0
      if (messageCount === 2) {
        setTimeout(async () => {
          await queryClient.invalidateQueries({ queryKey: ["chat", "list"] })
        }, 1000)
      }
    } catch (err) {
      console.error(err)
      Sentry.captureException(err)

      let displayErrorMessage = "There was an error with your request. Try again."
      let displayErrorCode = null

      displayErrorCode = err.response?.status
      try {
        const errorData = await err.response?.json()
        if (errorData && errorData.detail && displayErrorCode === 402) {
          displayErrorMessage = errorData.detail
        }
      } catch (parseError) {
        console.error("Error parsing error data:", parseError)
      }

      // Instead of updating the user message, add a new error message
      queryClient.setQueryData<ChatMessage[]>(["chat", chatId], (old = []) =>
        old.concat({
          id: crypto.randomUUID(),
          role: "error",
          error_code: displayErrorCode,
          error_message: displayErrorMessage,
          content: "",
        }),
      )
    } finally {
      setLoading(false)
    }
  }

  return {
    isLoading,
    sendMessage,
  }
}
