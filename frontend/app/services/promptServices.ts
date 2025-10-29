import { toPrompt, type ListPromptsResponse, type PromptResponse } from "@/types/prompt"

import apiClient from "@/lib/ky"

export async function listPrompts(params?: {
  is_global?: boolean
  q?: string
  sort?: "updated" | "alpha"
  order?: "asc" | "desc"
}) {
  return await apiClient
    .get("prompts", {
      searchParams: params as Record<string, string>,
    })
    .json<ListPromptsResponse>()
    .then((data) => data.prompts.map((prompt) => toPrompt(prompt)))
}

export async function listGlobalPrompts(limit?: number) {
  const response = await apiClient.get("prompts/global", {
    searchParams: limit ? { limit: limit.toString() } : {},
  })
  return await response.json<ListPromptsResponse>().then((data) => data.prompts.map((prompt) => toPrompt(prompt)))
}

export async function listSnippetPrompts(limit?: number) {
  const response = await apiClient.get("prompts/snippets", {
    searchParams: limit ? { limit: limit.toString() } : {},
  })
  return await response.json<ListPromptsResponse>().then((data) => data.prompts.map((prompt) => toPrompt(prompt)))
}

export async function createPrompt(data: { title: string; content: string; is_global: boolean }) {
  const response = await apiClient.post("prompts", {
    json: data,
  })
  return await response.json<PromptResponse>().then((data) => toPrompt(data))
}

export async function getPrompt(id: number) {
  const response = await apiClient.get(`prompts/${id}`)
  return await response.json<PromptResponse>().then((data) => toPrompt(data))
}

export async function updatePrompt(id: number, data: { title?: string; content?: string; is_global?: boolean }) {
  const response = await apiClient.patch(`prompts/${id}`, {
    json: data,
  })
  return await response.json<PromptResponse>().then((data) => toPrompt(data))
}

export async function deletePrompt(id: number) {
  return await apiClient.delete(`prompts/${id}`)
}
