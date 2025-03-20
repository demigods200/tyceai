import { useChatStore } from "@/hooks/use-chat-store"
import { streamChat } from "@/services/chatService"
import { callSearchKnowledgeBase } from "@/services/knowledgeBaseService"

export function useChat(chatId) {
  const { isLoading, error, addMessage, updateLastMessage, setLoading, setError, clearError } = useChatStore()

  const sendMessage = async (message) => {
    setLoading(true)
    clearError()

    const messageId = Date.now().toString()

    // Add the message to the conversation history chat store
    addMessage(message)

    let assistantMessageAdded = false
    let accumulatedContent = ""

    await streamChat(chatId, {
      message,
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
          if (toolCall.type === "function") {
            if (toolCall.function.name === "search_knowledge_base") {
              try {
                const toolResponse = await callSearchKnowledgeBase({
                  query_text: toolCall.function.arguments.query_text,
                  n_documents: toolCall.function.arguments.n_documents,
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
            } else if (toolCall.function.name === "edit") {
              try {
                // For edit tool, we don't need to make an actual API call
                // We just need to render the edit in the chat
                const toolResponse = "Generated edit operation is valid and could be applied to the Tiptap Editor."

                const functionCallResultMessage = {
                  role: "tool",
                  name: "edit",
                  content: toolResponse,
                  tool_call_id: toolCall.id,
                  id: `tool-response-${messageId}`,
                }
                await sendMessage(functionCallResultMessage)
              } catch (toolError) {
                console.error("Edit Tool Error:", toolError)
                setError(toolError.message)
              } finally {
                setLoading(false)
              }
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
