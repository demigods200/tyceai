export type Prompt = {
  id: string
  title: string
  content: string
  isGlobal: boolean
  userId: string
  createdAt: string
  updatedAt: string
}

export type ListPromptsResponse = {
  prompts: PromptResponse[]
  next_cursor: number | null
}

export type PromptResponse = {
  id: string
  title: string
  content: string
  is_global: boolean
  user_id: string
  created_at: string
  updated_at: string
}

export function toPrompt(response: PromptResponse): Prompt {
  return {
    id: response.id,
    title: response.title,
    content: response.content,
    isGlobal: response.is_global,
    userId: response.user_id,
    createdAt: response.created_at,
    updatedAt: response.updated_at,
  }
}
