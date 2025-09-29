import type { EditMessageRequest, EditMessageResponse } from "@/types/chat"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import type { ModelMessage } from "@/components/chat/pydantic-message/types"
import apiClient from "@/lib/ky"

export function useEditMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ chatId, messageId, content }: EditMessageRequest): Promise<EditMessageResponse> => {
      return apiClient
        .delete(`chat/${chatId}/${messageId}`, {
          json: { content },
        })
        .json<EditMessageResponse>()
    },
    onSuccess: (_, { chatId, messageId }) => {
      // Clear messages after the edited one
      queryClient.setQueryData<ModelMessage[]>(["chat", chatId], (oldMessages = []) => {
        const editedMessageIndex = oldMessages.findIndex((msg) => msg.id === messageId)
        if (editedMessageIndex === -1) {
          // If message not found, just invalidate and refetch
          queryClient.invalidateQueries({ queryKey: ["chat", chatId] })
          return oldMessages
        }
        // Keep only messages up to and including the edited message
        return oldMessages.slice(0, editedMessageIndex)
      })
    },
  })
}
