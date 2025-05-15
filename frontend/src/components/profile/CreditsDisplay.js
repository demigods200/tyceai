"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { apiClient } from "@/lib/http"

export default function CreditsDisplay({ userId }) {
  const creditType = "chat"
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [quantity, setQuantity] = useState(1)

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
  const percentRemaining = creditsGranted > 0 ? (remainingCredits / creditsGranted) * 100 : 0

  const { data: subscriptionStatus, isLoading: isLoadingSub } = useQuery({
    queryKey: ["has-active-subscription", userId],
    queryFn: async () => {
      const response = await apiClient.get("stripe/has-active-subscription")
      return response.data
    },
  })

  const hasActiveSubscription = subscriptionStatus?.active
  const isCanceled = subscriptionStatus?.canceled
  const cancelAt = subscriptionStatus?.cancel_at

  function formatDate(ts) {
    if (!ts) return ""
    const date = new Date(ts * 1000) // Stripe returns Unix timestamp in seconds
    return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
  }

  const handleBuyMore = async () => {
    setIsRedirecting(true)
    try {
      const response = await apiClient.post("stripe/create-checkout-session", { quantity })
      window.location.href = response.data.url
    } catch (error) {
      setIsRedirecting(false)
      alert("Failed to start checkout. Please try again later.")
    }
  }

  const handleManageSubscription = async () => {
    setIsRedirecting(true)
    try {
      const response = await apiClient.post("stripe/create-customer-portal-session")
      window.location.href = response.data.url
    } catch (error) {
      setIsRedirecting(false)
      alert("Failed to open customer portal. Please try again later.")
    }
  }

  return (
    <div className="flex items-center justify-between flex-1 bg-[#EDF1FD] rounded-2xl p-4">
      <div>
        <h3 className="text-lg font-semibold">Credits</h3>
        {isLoadingCreditsGranted || isLoadingCreditsUsed ? (
          <p>Loading...</p>
        ) : (
          <div className="mt-2 w-80 max-w-full">
            <Progress value={percentRemaining} />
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
      ) : hasActiveSubscription ? (
        <Button
          variant="outline"
          className="bg-transparent border-primary text-primary font-medium hover:bg-primary hover:text-white h-9 text-sm"
          onClick={handleManageSubscription}
          disabled={isRedirecting}>
          {isRedirecting ? "Redirecting..." : "Manage Subscription"}
        </Button>
      ) : (
        <div className="flex flex-col items-stretch gap-3 xs:flex-row xs:items-center xs:justify-end">
          <div className="flex items-center gap-2">
            <label htmlFor="credit-quantity" className="text-sm text-[#434459] whitespace-nowrap">
              Units:
            </label>
            <Input
              id="credit-quantity"
              type="number"
              min={1}
              max={10}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value))))}
              className="w-16 h-9 px-2 text-sm"
              disabled={isRedirecting}
            />
            <span className="text-xs text-[#434459] whitespace-nowrap">
              ({quantity * 500} credits / ${quantity * 20}/mo)
            </span>
          </div>
          <Button
            variant="outline"
            className="bg-transparent border-primary text-primary font-medium hover:bg-primary hover:text-white h-9 text-sm shrink-0"
            onClick={handleBuyMore}
            disabled={isRedirecting}>
            {isRedirecting ? "Redirecting..." : "Buy More"}
          </Button>
        </div>
      )}
    </div>
  )
}
