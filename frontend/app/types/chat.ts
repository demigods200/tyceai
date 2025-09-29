export type MessageRole = "user" | "assistant" | "tool" | "error"

export type AgentMode = "agent" | "manual"

export type AgentTool = "search" | "edit"

interface BaseMessage {
  id: string
  role: MessageRole
  content: string | null
  isLast?: boolean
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
  content: string
  attachments?: string[]
  attachments_processed?: Record<string, string[]> | null
  document_id?: string
  document?: { virtual_path: string } // virtual_path in backend is same as `documentPath` in frontend
  document_context?: string
  inline_context?: string
  search_filters?: Array<string>
  isStreaming?: boolean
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

export interface ErrorMessage extends BaseMessage {
  role: "error"
  error_code: number
  error_message: string
}

export interface EditMessageRequest {
  chatId: string
  messageId: string
  content: string
}

export interface EditMessageResponse extends UserMessage {
  mode?: AgentMode
  toolset_choices?: AgentTool[]
}

export type ChatMessage = UserMessage | AssistantMessage | ToolMessage | ErrorMessage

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

export type ChatEdit = {
  node_id: string
  operation_type: "insert" | "delete" | "replace"
  content_to_remove: string
  content: string
}
