"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import * as Sentry from "@sentry/nextjs"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconEye, IconEyeOff, IconLoader2, IconLockPassword, IconMail } from "@tabler/icons-react"
import { isServer, useMutation } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function SigninForm() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const supabaseError = new URLSearchParams(!isServer && window.location.hash)
  let { mutate, error, isPending, isError } = useMutation({
    async mutationFn(formData: FormData) {
      const email = formData.get("email").toString()
      const password = formData.get("password").toString()
      const supabase = createClientComponentClient()
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) {
        Sentry.captureMessage(error.message, "warning")
        throw error
      }
      router.push("/")
    },
  })

  if (supabaseError.get("error_description")) {
    error = new Error(supabaseError.get("error_description"))
    isError = true
    const errorMessage = `Error: ${supabaseError.get("error_description")} for email: ${supabaseError.get("email")}`
    Sentry.captureMessage(errorMessage, "warning")
  }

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
              required
              className="pl-10 pr-3 py-3"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="block text-sm font-semibold text-[#4f4f4f]">
            Password
          </label>

          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <IconLockPassword size={18} className="text-[#828282]" />
            </div>
            <Input
              type={showPassword ? "text" : "password"}
              id="password"
              name="password"
              required
              placeholder="Password"
              className="px-10"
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
      <Link href="/forgot" className="text-sm font-bold underline text-[#4f4f4f] mt-3 inline-block">
        Forgot your password?
      </Link>

      <Button variant="primary" className="mt-6 text-md" disabled={isPending}>
        {isPending && <IconLoader2 className="animate-spin" />}
        Sign in
      </Button>

      <p className="mt-4 text-sm text-[#4f4f4f]">
        By clicking on Sign in or Sign in with Google you agree to{" "}
        <Link href="#" className="text-[#333333] font-semibold">
          Terms of use
        </Link>{" "}
        and acknowledge you have read and understood our{" "}
        <Link href="#" className="text-[#333333] font-semibold">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  )
}
