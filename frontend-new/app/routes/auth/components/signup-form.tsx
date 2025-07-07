"use client"

import { useState } from "react"
import * as Sentry from "@sentry/react"
import { IconEye, IconEyeOff, IconLoader2, IconLockPassword, IconMail } from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"
import { Link, useLocation, useNavigate } from "react-router"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/client"

export default function SignupForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const promoCode = searchParams.get("promoCode")
  const [showPassword, setShowPassword] = useState(false)

  const { mutate, error, isPending, isError } = useMutation({
    async mutationFn(formData: FormData) {
      const email = formData.get("email")!.toString()
      const password = formData.get("password")!.toString()
      const supabase = createClient()
      const { error } = await supabase.auth.signUp({
        email,
        password,
      })
      // TODO: handle the case when user is already registered
      if (error) {
        Sentry.captureException(error)
        throw error
      }

      // Pass promo code to verify page
      const params = new URLSearchParams({ email })
      if (promoCode) {
        params.set("promoCode", promoCode)
      }
      navigate(`/verify?${params.toString()}`)
    },
  })

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        mutate(formData)
      }}>
      {isError && <p className="text-center mb-3 text-red-500 bg-red-100 py-2 rounded-xl">{error.message}</p>}
      <div className="space-y-5">
        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-semibold text-[#4f4f4f]">
            Email
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <IconMail size={18} className="text-[#828282]" />
            </div>
            <Input
              type="email"
              id="email"
              name="email"
              placeholder="Email address"
              className="pl-10 pr-3 py-3"
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="block text-sm font-semibold text-[#4f4f4f]">
            Create Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <IconLockPassword size={18} className="text-[#828282]" />
            </div>
            <Input
              type={showPassword ? "text" : "password"}
              id="password"
              name="password"
              placeholder="Password"
              className="px-10"
              required
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setShowPassword((old) => !old)}
              className="size-8 aspect-square absolute right-0 top-1/2 -translate-y-1/2 mr-2">
              {showPassword ? (
                <IconEyeOff size={18} className="text-[#828282]" />
              ) : (
                <IconEye size={18} className="text-[#828282]" />
              )}
            </Button>
          </div>
        </div>
      </div>

      <Button variant="primary" className="mt-6 text-md" disabled={isPending}>
        {isPending && <IconLoader2 className="animate-spin" />}
        Sign up
      </Button>

      <p className="mt-4 text-sm text-[#4f4f4f]">
        By clicking on Sign up or Sign up with Google you agree to{" "}
        <Link to="https://www.tyce.ai/legal/terms" target="_blank" className="text-[#333333] font-semibold">
          Terms of use
        </Link>{" "}
        and acknowledge you have read and understood our{" "}
        <Link to="https://www.tyce.ai/legal/privacy" target="_blank" className="text-[#333333] font-semibold">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  )
}
