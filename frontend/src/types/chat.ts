export type MessageRole = "user" | "assistant" | "tool"

interface BaseMessage {
  id: string
  role: MessageRole
  content: string | null
}

export interface ToolCall {
  id: string
  type: "function"
  function: {
    name: string
    arguments: string
  }
}

export interface UserMessage extends BaseMessage {
  role: "user"
  attachments?: string[]
  attachments_processed?: Record<string, string[]> | null
  edit_file?: string | null
  edit_file_md?: string | null
  edit_file_flat_structure?: string | null
  inline_context?: string
  error_code?: number | null
  error_message?: string | null
}

export interface AssistantMessage extends BaseMessage {
  role: "assistant"
  tool_calls?: ToolCall[] | null
  isStreaming: boolean
}

export interface ToolMessage extends BaseMessage {
  role: "tool"
  tool_call_id: string
}

export type ChatMessage = UserMessage | AssistantMessage | ToolMessage

export interface ChatStore {
  messages: ChatMessage[]
  isLoading: boolean
  error: Error | null
  setMessages: (messages: ChatMessage[]) => void
  addMessage: (message: ChatMessage) => void
  upsertMessage: (message: Partial<ChatMessage>) => void
  addToolMessages: (messages: ToolMessage[]) => void
  setLoading: (isLoading: boolean) => void
  setError: (error: Error | null) => void
  clearError: () => void
}
