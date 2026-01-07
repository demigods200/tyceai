export type Prompt = {
  id: string
  type: "style" | "action"
  title: string
  content: string
  is_context: boolean
  style_prompt_document: string | null
  style_prompt_type: string[] | null
  user_id: string
  created_at: string
  updated_at: string
}

export type ListPromptsResponse = {
  prompts: PromptResponse[]
  next_cursor: number | null
}

export type PromptResponse = {
  id: string
  type: "style" | "action"
  title: string
  content: string
  is_context: boolean
  user_id: string
  style_prompt_document: string | null
  style_prompt_type: string[] | null
  created_at: string
  updated_at: string
}
