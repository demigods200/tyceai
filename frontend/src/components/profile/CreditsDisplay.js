"use client"

import { useQuery } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/http"

export default function CreditsDisplay({ userId }) {
  const { data: chatRequests = 0, isLoading } = useQuery({
    queryKey: ["chat-requests", userId],
    queryFn: async () => {
      const response = await apiClient.get(`/chat-requests/${userId}`)
      return response.data.chat_requests
    },
  })

  const totalCredits = 100
  const remainingCredits = totalCredits - chatRequests

  return (
    <div className="flex items-center justify-between flex-1 bg-[#EDF1FD] rounded-2xl p-4">
      <div>
        <h3>Credits</h3>
        <p className="font-semibold text-2xl">{isLoading ? "..." : `${remainingCredits}/${totalCredits}`}</p>
      </div>
      <Button
        variant="outline"
        className="bg-transparent border-primary text-primary font-medium hover:bg-primary hover:text-white">
        Buy More
      </Button>
    </div>
  )
}
