import { useEffect, useState } from "react"
import { useIsMobile } from "@/hooks/use-mobile"

const ONBOARDING_STORAGE_KEY = "onboarding"
const ONBOARDING_MESSAGE = "Show me how to use Tyce"

export function useOnboardingTour() {
  const isMobile = useIsMobile()

  const [shouldStartOnboarding, setShouldStartOnboarding] = useState(() => {
    return localStorage.getItem(ONBOARDING_STORAGE_KEY) === "true"
  })

  useEffect(() => {
    // Cancel on mobile
    if (isMobile && shouldStartOnboarding) {
      localStorage.removeItem(ONBOARDING_STORAGE_KEY)
      setShouldStartOnboarding(false)
      return
    }

    if (!shouldStartOnboarding || isMobile) return

    // Auto-send "onboarding" message after a short delay
    const timeoutId = setTimeout(() => {
      if (window.onSendComposeMessage) {
        window.onSendComposeMessage({
          message: ONBOARDING_MESSAGE,
          tools: [],
          mode: "manual",
          attachments: [],
          searchPaths: [],
        })

        localStorage.removeItem(ONBOARDING_STORAGE_KEY)
        setShouldStartOnboarding(false)
      }
    }, 500)

    return () => clearTimeout(timeoutId)
  }, [shouldStartOnboarding, isMobile])

  return {
    isSettingUpOnboarding: false,
  }
}
