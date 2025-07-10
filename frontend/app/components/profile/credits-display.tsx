import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import dayjs from "@/lib/dayjs"
import apiClient from "@/lib/ky"

export default function CreditsDisplay({ userId }: { userId: string }) {
  const creditType = "chat"
  const [isRedirecting, setIsRedirecting] = useState(false)

  const { data: creditSummary, isLoading: isLoadingCreditSummary } = useQuery({
    queryKey: ["credit-summary", userId],
    queryFn: async () => {
      return apiClient
        .get(`credit/summary/${userId}`, { searchParams: { credit_type: creditType } })
        .json<{ credits_granted: number; credits_used: number }>()
    },
  })

  const creditsGranted = creditSummary?.credits_granted ?? 0
  const creditsUsed = creditSummary?.credits_used ?? 0
  const remainingCredits = creditsGranted - creditsUsed
  const percentRemaining = creditsGranted > 0 ? (remainingCredits / creditsGranted) * 100 : 0

  const { data: subscriptionStatus, isLoading: isLoadingSub } = useQuery({
    queryKey: ["has-active-subscription", userId],
    queryFn: async () => {
      return apiClient
        .get("stripe/has-active-subscription")
        .json<{ active: boolean; canceled: boolean; cancel_at: number; subscription_type: string }>()
    },
  })

  const isCanceled = subscriptionStatus?.canceled
  const cancelAt = subscriptionStatus?.cancel_at
  const subscriptionType = subscriptionStatus?.subscription_type

  function formatDate(ts?: number) {
    if (!ts) return ""
    return dayjs.unix(ts).format("MMM D, YYYY")
  }

  const handleManageSubscription = async () => {
    setIsRedirecting(true)
    try {
      const response = await apiClient.post("stripe/create-customer-portal-session").json<{ url: string }>()
      window.location.href = response.url
    } catch (error) {
      setIsRedirecting(false)
      console.error(error)
      alert("Failed to open customer portal. Please try again later.")
    }
  }

  return (
    <div className="flex items-center justify-between flex-1 bg-[#EDF1FD] rounded-2xl p-4">
      <div>
        <h3 className="text-lg font-semibold">Credits</h3>
        {isLoadingCreditSummary ? (
          <p>Loading...</p>
        ) : (
          <div className="mt-2 w-80 max-w-full">
            <Progress value={percentRemaining} className="bg-gray-300" />
            <div className="text-md text-[#434459] mt-1">
              {creditsGranted === 0
                ? "No credits granted yet"
                : `${Math.max(0, remainingCredits)} credits left out of ${creditsGranted}.`}
            </div>
          </div>
        )}
        {isCanceled && (
          <p className="text-sm text-[#434459] mt-2">
            Subscription ends on: <span className="font-medium">{formatDate(cancelAt)}</span>
          </p>
        )}
      </div>

      {isLoadingSub ? (
        <Button variant="outline" disabled>
          Loading...
        </Button>
      ) : (
        <Button
          variant="primary"
          className="font-medium h-9 text-sm"
          onClick={handleManageSubscription}
          disabled={isRedirecting}>
          {isRedirecting ? "Redirecting..." : subscriptionType === "free" ? "Buy Credits" : "Manage Subscription"}
        </Button>
      )}
    </div>
  )
}
