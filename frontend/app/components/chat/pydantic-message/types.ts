import type { Attachment } from "@/stores/compose-store"
import type { AgentTool } from "@/types/chat"

type UserContent = string

type Usage = {
  /**Number of requests made to the LLM API. */
  requests: number
  /** Tokens used in processing requests. */
  request_tokens?: number
  /** Tokens used in generating responses. */
  response_tokens?: number
  /** Total tokens used in the whole run, should generally be equal to `request_tokens + response_tokens`. */
  total_tokens?: number
  /**Any extra details returned by the model.*/
  details?: Record<string, number>
}

type BasePart = {
  timestamp: number
}

export type CommonProps = {
  isLast: boolean
  isLoading: boolean
}

export type UserPromptPart = BasePart & {
  part_kind: "user-prompt"
  content: UserContent
  search_filters?: string[] // Backward compatibility for search_filters
  toolset_choice?: AgentTool[]
}

export type SystemPromptPart = BasePart & {
  part_kind: "system-prompt"
  content: string
  dynamic_ref?: string
}

export type ToolReturnPart = BasePart & {
  part_kind: "tool-return"
  tool_name: string
  content: any
  tool_call_id: string
  metadata?: any
}

export type RetryPromptPart = BasePart & {
  part_kind: "retry-prompt"
  content: string[] | string
  tool_name?: string
  tool_call_id: string
}

export type ErrorPart = BasePart & {
  part_kind: "error"
  content: Error
}

export type ModelRequestPart = UserPromptPart | SystemPromptPart | ToolReturnPart | RetryPromptPart | ErrorPart // This is our custom part to display errors

export type ModelRequest = {
  id: string
  kind: "request"
  instructions?: string
  parts: ModelRequestPart[]
}

export type TextPart = {
  part_kind: "text"
  content: string
}

export type ToolCallPart<T extends Record<string, any> = Record<string, any>> = {
  part_kind: "tool-call"
  tool_name: string
  args?: Partial<T>
  tool_call_id: string
}

export type ThinkingPart = {
  part_kind: "thinking"
  content: string
  id?: string
  /** The signature is only available on the Anthropic models. */
  signature?: string
}

export type ModelResponsePart = TextPart | ToolCallPart | ThinkingPart

export type ModelResponse = {
  id: string
  kind: "response"
  usage: Usage
  /** The name of the model that generated the response. */
  model_name?: string
  timestamp: number
  /** Additional vendor-specific details in a serializable format.

    This allows storing selected vendor-specific data that isn't mapped to standard ModelResponse fields.
    For OpenAI models, this may include 'logprobs', 'finish_reason', etc. */
  vendor_details?: Record<string, any>
  /** Vendor ID as specified by the model provider. This can be used to track the specific request to the model. */
  vendor_id?: string
  parts: ModelResponsePart[]
}

export type MessageMeta = {
  attachments?: Attachment[]
  attachments_processed?: Record<string, string[]> | null
  document_id?: string
  document?: { virtual_path: string } // virtual_path in backend is same as `documentPath` in frontend
  document_context?: string
  inline_context?: string
}

export type ModelMessage = (ModelRequest | ModelResponse) & MessageMeta
export type UserPromptProps = CommonProps & UserPromptPart & MessageMeta & { id: string }
