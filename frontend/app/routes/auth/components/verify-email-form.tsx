import { useEffect, useState } from "react"
import * as Sentry from "@sentry/react-router"
import { IconLoader2 } from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { useLocation, useNavigate } from "react-router"

import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import LoadingOverlay from "@/components/ui/loading-overlay"
import apiClient from "@/lib/ky"
import { createClient } from "@/lib/supabase/client"

export default function VerifyForm({ email }: { email: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const supabase = createClient()
  const promoCode = searchParams.get("promoCode")!
  const [otp, setOtp] = useState("")
  const [resendMessage, setResendMessage] = useState("")
  const [resendError, setResendError] = useState("")
  const [loadingSignup, setLoadingSignup] = useState(false)
  const [showLoginHint, setShowLoginHint] = useState(false)

  // Reveal hint after a delay. We don't support a flow of sign-up for registered users, so just hint to users for now
  useEffect(() => {
    const timerId = setTimeout(() => setShowLoginHint(true), 20 * 1000)
    return () => clearTimeout(timerId)
  }, [])

  const {
    mutate: verifyOtpMutate,
    isPending: isVerifying,
    isError: isVerifyError,
    error: verifyError,
  } = useMutation({
    mutationFn: async (token: string) => {
      setLoadingSignup(true)
      const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "signup" })
      if (error) {
        setLoadingSignup(false)
        console.error(error)
        Sentry.captureException(error)
        throw error
      }

      // TODO: move to the sign up form, but session there with Authorization header
      // doesn't exist yet... so we are creating it when user verifies email
      if (data.session) {
        try {
          await apiClient.get("user/", {
            searchParams: {
              promo_code: promoCode,
            },
          })
        } catch (error) {
          console.error("Failed to create user in database:", error)
          Sentry.captureException(error)
        }
      }

      localStorage.setItem("onboarding", "true")
      navigate("/workspace?mode=both") // onboarding document will be opened in /workspace
    },
    onError: (error) => {
      setLoadingSignup(false)
      Sentry.captureException(error)
    },
  })

  const { mutate: resendOtpMutate, isPending: isResending } = useMutation({
    mutationFn: async () => {
      setResendMessage("")
      setResendError("")
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email,
      })
      if (error) {
        Sentry.captureException(error)
        throw error
      }
    },
    onSuccess: () => {
      setResendMessage("A new verification code has been sent.")
    },
    onError: (error) => {
      setResendError(error.message || "Failed to resend code. Please try again.")
      Sentry.captureException(error)
    },
  })

  return (
    <>
      {loadingSignup && <LoadingOverlay text="Setting up your account..." />}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (otp.length === 6) {
            verifyOtpMutate(otp)
          }
        }}
        className="flex flex-col items-center w-full">
        {isVerifyError && <p className="mb-3 text-sm text-red-600">{verifyError?.message}</p>}

        <InputOTP maxLength={6} value={otp} onChange={(value) => setOtp(value)} pattern={REGEXP_ONLY_DIGITS}>
          <InputOTPGroup>
            <InputOTPSlot index={0} className="h-12 w-10 text-lg" />
          </InputOTPGroup>
          <InputOTPGroup>
            <InputOTPSlot index={1} className="h-12 w-10 text-lg" />
          </InputOTPGroup>
          <InputOTPGroup>
            <InputOTPSlot index={2} className="h-12 w-10 text-lg" />
          </InputOTPGroup>
          <InputOTPGroup>
            <InputOTPSlot index={3} className="h-12 w-10 text-lg" />
          </InputOTPGroup>
          <InputOTPGroup>
            <InputOTPSlot index={4} className="h-12 w-10 text-lg" />
          </InputOTPGroup>
          <InputOTPGroup>
            <InputOTPSlot index={5} className="h-12 w-10 text-lg" />
          </InputOTPGroup>
        </InputOTP>

        <Button type="submit" variant="primary" className="mt-6 w-full" disabled={isVerifying || otp.length !== 6}>
          {isVerifying ? <IconLoader2 className="animate-spin" /> : "Verify and Continue"}
        </Button>

        <div className="mt-4 text-center w-full">
          {resendMessage && <p className="text-sm text-green-600 mb-2">{resendMessage}</p>}
          {resendError && <p className="text-sm text-red-600 mb-2">{resendError}</p>}

          <Button
            type="button"
            variant="ghost"
            className="max-w-min text-sm"
            onClick={() => resendOtpMutate()}
            disabled={isResending}>
            {isResending ? <IconLoader2 className="animate-spin" /> : "Resend Code"}
          </Button>
          <p
            className={`mt-2 text-xs text-muted-foreground max-w-xs mx-auto transition-opacity duration-700 ease-in-out ${showLoginHint ? "opacity-100" : "opacity-0"}`}>
            If you don't receive an email with a code within a few minutes, you might already have an account. Try
            logging in or use "Forgot password".
          </p>
        </div>
      </form>
    </>
  )
}
