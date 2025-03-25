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
  attachments_md?: string[]
  edit_file?: string | null
  edit_file_md?: string | null
  edit_file_flat_structure?: string | null
}

export interface AssistantMessage extends BaseMessage {
  role: "assistant"
  tool_calls?: ToolCall[] | null
}

export interface ToolMessage extends BaseMessage {
  role: "tool"
  name?: string | null
  tool_call_id: string
}

export type ChatMessage = UserMessage | AssistantMessage | ToolMessage

export interface ChatStore {
  messages: ChatMessage[]
  isLoading: boolean
  error: Error | null
  setMessages: (messages: ChatMessage[]) => void
  addMessage: (message: Partial<ChatMessage>) => void
  upsertMessage: (message: Partial<ChatMessage>) => void
  addToolMessages: (messages: Partial<ToolMessage>[]) => void
  setLoading: (isLoading: boolean) => void
  setError: (error: Error | null) => void
  clearError: () => void
}
