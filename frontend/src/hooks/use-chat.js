import { useChatStore } from "@/hooks/use-chat-store"
import { callGenerateQuestions, streamChat } from "@/services/chatService"

export function useChat() {
  const { isLoading, error, addMessage, updateLastMessage, setLoading, setError, clearError } = useChatStore()

  const formatMessageWithAttachments = (message) => {
    if (!message.attachments?.length) return message.content
    console.log("message", message.attachments)

    const attachmentContents = message.attachments
      .map((attachment) => `[${attachment.name}]:\n${attachment.content}`)
      .join("\n\n")

    return `Attached Documents:\n"""\n${attachmentContents}\n"""\n\nUser Message:\n${message.content}`
  }

  const sendMessage = async (message) => {
    setLoading(true)
    clearError()

    const messageId = Date.now().toString()
    const messageWithId = { ...message, id: `${message.role}-${messageId}` }

    // Add the message to the conversation with attachments
    addMessage(messageWithId)

    // Get the updated messages from chat store
    const currentMessages = useChatStore.getState().messages

    // Format messages for the API, handling attachments
    const apiMessages = currentMessages.map((msg) =>
      msg.role === "user" ? { ...msg, content: formatMessageWithAttachments(msg) } : msg,
    )
    console.log("apiMessages", apiMessages)

    let assistantMessageAdded = false
    let accumulatedContent = ""

    await streamChat({
      messages: apiMessages,
      onMessage: async (data) => {
        if (data.content) {
          if (!assistantMessageAdded) {
            // Add assistant message with initial content
            addMessage({
              role: "assistant",
              content: "",
              id: `assistant-${messageId}`,
            })
            assistantMessageAdded = true
          }
          accumulatedContent += data.content
          updateLastMessage(accumulatedContent)
        } else if (data.tool_calls) {
          // If we get tool call, we need to get the response of the tool/function call and call LLM again
          const toolCall = data.tool_calls[0] // Assuming one tool call at a time
          const assistantMessageWithToolCall = {
            role: "assistant",
            tool_calls: [toolCall],
            content: "",
            id: `assistant-toolcall-${messageId}`,
          }
          addMessage(assistantMessageWithToolCall)

          // Call the corresponding tool
          if (toolCall.type === "function" && toolCall.function.name === "generate_questions") {
            try {
              const args = toolCall.function.arguments

              // Make API call to /generate-questions
              const toolResponse = await callGenerateQuestions({
                template_url: args.template_url,
                messages: apiMessages,
              })

              const functionCallResultMessage = {
                role: "tool",
                name: "generate_questions",
                content: JSON.stringify(toolResponse),
                tool_call_id: toolCall.id,
                id: `tool-response-${messageId}`,
              }
              // Send the tool response back to the assistant
              await sendMessage(functionCallResultMessage)
            } catch (toolError) {
              console.error("Tool Error:", toolError)
              setError(toolError.message)
            } finally {
              setLoading(false)
            }
          }
        }
      },
      onError: (errorMessage) => {
        setError(errorMessage)
        setLoading(false)
      },
      onDone: () => {
        if (!isLoading) {
          setLoading(false)
        }
      },
    })
  }

  return {
    messages: useChatStore((state) => state.messages),
    isLoading,
    error,
    sendMessage,
    clearError,
  }
}
