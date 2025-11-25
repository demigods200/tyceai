import { useEffect, useState } from "react"
import { useIsMobile } from "@/hooks/use-mobile"
import { useLocation } from "react-router"

const ONBOARDING_STORAGE_KEY = "onboarding"
const ONBOARDING_MESSAGE = "Show me how to use Tyce"

export function useOnboardingTour() {
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const isMobile = useIsMobile()
  const [shouldStartOnboarding, setShouldStartOnboarding] = useState(false)

  // Check if onboarding is needed on mount
  useEffect(() => {
    const isOnboarding = localStorage.getItem(ONBOARDING_STORAGE_KEY) === "true"
    setShouldStartOnboarding(isOnboarding)
  }, [])

  // Remove onboarding flag on mobile
  useEffect(() => {
    if (isMobile) {
      localStorage.removeItem(ONBOARDING_STORAGE_KEY)
      setShouldStartOnboarding(false)
    }
  }, [isMobile])

  // Auto-send onboarding message after a short delay
  useEffect(() => {
    if (!shouldStartOnboarding || isMobile) return

    const timeoutId = setTimeout(() => {
      // Wait for the page to load and the message handler to be ready
      if (window.onSendComposeMessage) {
        window.onSendComposeMessage({
          message: ONBOARDING_MESSAGE,
          tools: [],
          mode: "manual",
          attachments: [],
          searchPaths: [],
        })

        // Clean up after sending
        localStorage.removeItem(ONBOARDING_STORAGE_KEY)
        setShouldStartOnboarding(false)
      }
    }, 500)

    return () => clearTimeout(timeoutId)
  }, [shouldStartOnboarding, isMobile, searchParams])

  // No loading state needed anymore
  return {
    isSettingUpOnboarding: false,
  }
}
