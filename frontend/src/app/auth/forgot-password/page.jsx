"use client"

import { useState } from "react"
import Image from "next/image"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

export default function Page() {
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")

  const supabase = createClientComponentClient()

  async function handlePasswordReset(e) {
    e.preventDefault()
    const response = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    })
    if (response.error) {
      setMessage(response.error.message)
    } else {
      setMessage("Please check your email to reset your password")
    }
  }

  return (
    <div className="flex flex-col pt-16 md:pt-0 md:flex-row min-h-screen bg-gradient-to-r from-black to-blue-800 text-white">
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
          <h2 className="mb-2 text-2xl md:text-3xl font-semibold">Forgot Password</h2>
          <form onSubmit={handlePasswordReset} className="space-y-6">
            <div className="space-y-4 md:space-y-2">
              <label htmlFor="email" className="block text-base">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 w-full rounded-lg border-0 bg-white px-4 text-black shadow-sm ring-0 focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. adam@example.com"
              />
            </div>
            {message && <p className="text-sm text-red-500">{message}</p>}
            <button
              type="submit"
              className="w-full rounded-md bg-blue-600 px-4 py-2 text-md font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
              Forgot Password
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
