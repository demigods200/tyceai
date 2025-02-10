import { useChatStore } from "@/hooks/use-chat-store"
import { callGenerateQuestions, streamChat } from "@/services/chatService"
import { callSearchKnowledgeBase } from "@/services/knowledgeBaseService"

export function useChat() {
  const { isLoading, error, addMessage, updateLastMessage, setLoading, setError, clearError } = useChatStore()

  const sendMessage = async (message) => {
    setLoading(true)
    clearError()

    const messageId = Date.now().toString()
    const messageWithId = { ...message, id: `${message.role}-${messageId}` }

    // Add the message to the conversation history chat store
    addMessage(messageWithId)

    // Get the updated messages from chat store
    const currentMessages = useChatStore.getState().messages

    let assistantMessageAdded = false
    let accumulatedContent = ""

    await streamChat({
      messages: currentMessages,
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
          if (
            toolCall.type === "function" &&
            toolCall.function.name === "generate_questions_to_fill_missing_information"
          ) {
            try {
              const args = toolCall.function.arguments
              const toolResponse = await callGenerateQuestions({
                template_url: args.template_url,
                messages: currentMessages,
              })

              const functionCallResultMessage = {
                role: "tool",
                name: "generate_questions_to_fill_missing_information",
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
          } else if (toolCall.type === "function" && toolCall.function.name === "search_knowledge_base") {
            try {
              const args = toolCall.function.arguments
              const toolResponse = await callSearchKnowledgeBase({
                query_text: args.query_text,
                n_documents: args.n_documents,
              })

              const functionCallResultMessage = {
                role: "tool",
                name: "search_knowledge_base",
                content: JSON.stringify(toolResponse),
                tool_call_id: toolCall.id,
                id: `tool-response-${messageId}`,
              }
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
