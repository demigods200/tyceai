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

export type ModelRequestPart = UserPromptPart | SystemPromptPart | ToolReturnPart | RetryPromptPart

export type ModelRequest = {
  kind: "request"
  instructions?: string
  parts: ModelRequestPart[]
}

export type TextPart = {
  part_kind: "text"
  content: string
}

export type ToolCallPart = {
  part_kind: "tool-call"
  tool_name: string
  args?: Record<string, any>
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

export type ModelMessage = ModelRequest | ModelResponse
