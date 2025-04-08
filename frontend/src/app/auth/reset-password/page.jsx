"use client"

import { useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { Eye, EyeOff } from "lucide-react"

export default function Page() {
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState("")
  const router = useRouter()

  const supabase = createClientComponentClient()

  async function handlePasswordReset(e) {
    e.preventDefault()
    const response = await supabase.auth.updateUser({ password })
    if (response.data.user) {
      return router.push("/")
    }
    setMessage(response.error.message)
  }

  return (
    <div className="flex flex-col pt-16 md:pt-0 md:flex-row min-h-screen bg-linear-to-r from-black to-blue-800 text-white">
      {/* Left side */}
      <div className="flex w-full md:w-1/2 flex-col justify-center p-4 md:p-0">
        <div className="flex flex-col items-center mb-12">
          <div className="relative">
            <div className="absolute -top-16 -left-20">
              <Image src="/tyce-logo-blue-bg.svg" alt="Tyce Logo" width={90} height={90} />
            </div>
            <h1 className="text-5xl md:text-7xl font-semibold">Tyce</h1>
          </div>
        </div>
        <p className="text-xl md:text-2xl font-light leading-snug text-center md:pl-16">
          Generate, Edit and Sign documents with AI.
        </p>
      </div>
      {/* Right side */}
      <div className="flex w-full md:w-1/2 mt-8 md:mt-0 items-center justify-center p-4 md:p-0">
        <div className="w-full max-w-md">
          <h2 className="mb-2 text-2xl md:text-3xl font-semibold">Reset Password</h2>
          <form onSubmit={handlePasswordReset} className="space-y-6">
            <div className="space-y-2">
              <label htmlFor="password" className="block text-base">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 w-full rounded-lg border-0 bg-white px-4 pr-12 text-black shadow-xs ring-0 focus:ring-2 focus:ring-blue-500"
                  placeholder="Create a strong password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="password" className="block text-base">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-12 w-full rounded-lg border-0 bg-white px-4 pr-12 text-black shadow-xs ring-0 focus:ring-2 focus:ring-blue-500"
                  placeholder="Create a strong password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            {message && <p className="text-sm text-red-500">{message}</p>}
            <button
              type="submit"
              disabled={password !== confirmPassword}
              className="w-full rounded-md bg-blue-600 px-4 py-2 text-md font-medium text-white hover:bg-blue-700 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
              Forgot Password
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
