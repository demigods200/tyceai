export type Prompt = {
  id: string
  type: "style" | "action"
  title: string
  content: string
  is_context: boolean
  file_ref: string | null
  style_filter: string[] | null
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
  file_ref: string | null
  style_filter: string[] | null
  created_at: string
  updated_at: string
}
