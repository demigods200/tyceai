"use client"

import { useQuery } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/http"

export default function CreditsDisplay({ userId }) {
  const creditType = "chat"

  const { data: creditsGranted = 0, isLoading: isLoadingCreditsGranted } = useQuery({
    queryKey: ["credits-granted", userId],
    queryFn: async () => {
      const response = await apiClient.get(`/credit/granted/${userId}?credit_type=${creditType}`)
      return response.data.credits_granted
    },
  })

  const { data: creditsUsed = 0, isLoading: isLoadingCreditsUsed } = useQuery({
    queryKey: ["credits-used", userId],
    queryFn: async () => {
      const response = await apiClient.get(`/credit/used/${userId}?credit_type=${creditType}`)
      return response.data.credits_used
    },
  })

  const remainingCredits = creditsGranted - creditsUsed

  return (
    <div className="flex items-center justify-between flex-1 bg-[#EDF1FD] rounded-2xl p-4">
      <div>
        <h3>Credits</h3>
        <p className="font-semibold text-2xl">
          {isLoadingCreditsGranted || isLoadingCreditsUsed ? "..." : `${remainingCredits}/${creditsGranted}`}
        </p>
      </div>
      <Button
        variant="outline"
        className="bg-transparent border-primary text-primary font-medium hover:bg-primary hover:text-white">
        Buy More
      </Button>
    </div>
  )
}
