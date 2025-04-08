"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { Eye, EyeOff } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function PageJs() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState(null)

  const supabase = createClientComponentClient()

  useEffect(() => {
    supabase.auth.getUser().then((response) => {
      if (response.data.user) {
        router.push("/home")
      }
    })
  }, [router, supabase.auth])

  const handleLogin = async (e) => {
    e.preventDefault()
    setError(null)

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) {
        throw error
      }
      router.push("/home")
    } catch (error) {
      setError(error.message)
    }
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
          <h2 className="mb-2 text-2xl md:text-3xl font-semibold">Sign In</h2>
          <Button
            className="bg-primary"
            onClick={() =>
              supabase.auth.signInWithOAuth({
                provider: "google",
                options: {
                  redirectTo: window.location.origin + "/signin",
                },
              })
            }>
            Sign in with google
          </Button>
          <p className="mb-8 text-sm">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="underline">
              Sign Up
            </Link>
          </p>
          <form onSubmit={handleLogin} className="space-y-6">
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
                className="h-12 w-full rounded-lg border-0 bg-white px-4 text-black shadow-xs ring-0 focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. adam@example.com"
              />
            </div>

            <div className="space-y-4 md:space-y-2">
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
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded-sm border-gray-300 bg-gray-700 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-300">
                  Keep me signed in
                </label>
              </div>
              <div className="text-sm">
                <Link href="/auth/forgot-password" className="underline">
                  Forgot password?
                </Link>
              </div>
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-md bg-blue-600 px-4 py-2 text-md font-medium text-white hover:bg-blue-700 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
              Sign In
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
