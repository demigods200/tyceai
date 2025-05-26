"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconEye, IconEyeOff, IconLoader2, IconLockPassword } from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function ResetPasswordForm() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const { mutate, error, isPending, isError } = useMutation({
    async mutationFn(formData: FormData) {
      const password = formData.get("password").toString()
      const confirmPassword = formData.get("confirmPassword").toString()
      if (password !== confirmPassword) {
        throw new Error("Password doesn't match")
      }
      const supabase = createClientComponentClient()
      const { error } = await supabase.auth.updateUser({
        password,
      })
      if (error) {
        throw error
      }
      router.push("/")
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
          <label htmlFor="password" className="block text-sm text-[#4f4f4f]">
            New Password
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
              placeholder="********"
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
        <div className="space-y-2">
          <label htmlFor="confirmPassword" className="block text-sm text-[#4f4f4f]">
            Confirm New Password
          </label>

          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <IconLockPassword size={18} className="text-[#828282]" />
            </div>
            <Input
              type={showPassword ? "text" : "password"}
              id="confirmPassword"
              name="confirmPassword"
              required
              placeholder="********"
              className="px-10"
            />
          </div>
        </div>
      </div>
      <Button variant="primary" className="mt-6" disabled={isPending}>
        {isPending && <IconLoader2 className="animate-spin" />}
        Save Password
      </Button>
    </form>
  )
}
