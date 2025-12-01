import type { Attachment } from "@/stores/attachment-store"

export type MessageRole = "user" | "assistant" | "tool" | "error"

export type AgentMode = "agent" | "manual"

export type AgentTool = "search" | "edit"

export type ModelId =
  | "claude-sonnet-4-5-20250929"
  | "claude-haiku-4-5-20251001"
  | "claude-opus-4-5-20251101"
  | "gpt-5.1-2025-11-13"
  | "gpt-4.1-2025-04-14"
  | "google-gla:gemini-3-pro-preview"
  | "google-gla:gemini-flash-latest"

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
  attachments: Attachment[]
  attachments_processed?: Record<string, string[]> | null
  document_id?: string
  document?: { virtual_path: string } // virtual_path in backend is same as `documentPath` in frontend
  document_context?: string
  inline_context?: string
  search_filters?: Array<string>
  toolset_choice?: AgentTool[]
  model: ModelId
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
