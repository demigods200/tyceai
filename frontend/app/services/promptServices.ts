import { type ListPromptsResponse, type PromptResponse } from "@/types/prompt"

import apiClient from "@/lib/ky"

export async function listPrompts(params?: {
  is_context?: boolean
  q?: string
  sort?: "updated" | "title"
  order?: "asc" | "desc"
}) {
  return await apiClient
    .get("prompt", {
      searchParams: params as Record<string, string>,
    })
    .json<ListPromptsResponse>()
    .then((res) => res.prompts)
}

export async function createPrompt(data: FormData) {
  const response = await apiClient.post("prompt", {
    body: data,
  })
  return response.json<PromptResponse>()
}

export async function getPrompt(id: string) {
  const response = await apiClient.get(`prompt/${id}`)
  return response.json<PromptResponse>()
}

export async function updatePrompt(id: string, data: FormData) {
  const response = await apiClient.patch(`prompt/${id}`, {
    body: data,
  })
  return response.json<PromptResponse>()
}

export async function deletePrompt(id: string) {
  return await apiClient.delete(`prompt/${id}`)
}
