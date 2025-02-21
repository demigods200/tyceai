"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { Eye, EyeOff } from "lucide-react"

export default function SignUpPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [emailError, setEmailError] = useState("")

  const supabase = createClientComponentClient()

  const validateEmail = (email) => {
    const emailRegex =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/
    return emailRegex.test(email)
  }

  const handleSignUp = async (e) => {
    e.preventDefault()
    setError(null)
    setEmailError("")

    if (!validateEmail(email)) {
      setEmailError("Please enter a valid email address")
      return
    }

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (error) throw error
      setIsSubmitted(true)
    } catch (error) {
      setError(error.message)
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
      {/* Right side - Sign Up form */}
      <div className="flex w-full md:w-1/2 mt-8 md:mt-0 items-center justify-center p-4 md:p-0">
        <div className="w-full max-w-md">
          {isSubmitted ? (
            <div className="text-center space-y-4">
              <h3 className="text-xl font-medium">Check your email</h3>
              <p className="text-gray-400">
                We&apos;ve sent you a confirmation email. Please check your inbox and follow the instructions to
                complete your registration.
              </p>
            </div>
          ) : (
            <div>
              <h2 className="mb-2 text-2xl md:text-3xl font-semibold">Sign Up</h2>
              <p className="mb-8 text-sm">
                Already have an account?{" "}
                <Link href="/signin" className="underline">
                  Sign In
                </Link>
              </p>
              <form onSubmit={handleSignUp} className="space-y-6">
                <div className="space-y-2">
                  <label htmlFor="email" className="block text-base">
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`h-12 w-full rounded-lg border-0 bg-white px-4 text-black shadow-sm ring-0 focus:ring-2 focus:ring-blue-500 ${
                      emailError ? "ring-2 ring-red-500" : ""
                    }`}
                    placeholder="e.g. adam@example.com"
                  />
                  {emailError && <p className="text-sm text-red-500">{emailError}</p>}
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
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 w-full rounded-lg border-0 bg-white px-4 pr-12 text-black shadow-sm ring-0 focus:ring-2 focus:ring-blue-500"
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
                {error && <p className="text-sm text-red-500">{error}</p>}
                <button
                  type="submit"
                  className="w-full rounded-md bg-blue-600 px-4 py-2 text-md font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
                  Create Account
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
