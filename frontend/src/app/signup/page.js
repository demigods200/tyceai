'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Eye, EyeOff } from 'lucide-react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'

export default function SignUpPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)

  const supabase = createClientComponentClient()

  const handleSignUp = async (e) => {
    e.preventDefault()
    setError(null)
    
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      })
      if (error) throw error
      // Handle successful sign-up (e.g., show confirmation message, redirect)
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <div className="flex min-h-screen bg-black text-white">
      {/* Left side - similar to signin page */}
      <div className="flex w-1/2 flex-col justify-center p-12">
        <div className="flex items-center gap-12 mb-8">
          <div>
            <Image src="/tyce-logo.svg" alt="Tyce Logo" width={100} height={100} />
          </div>
          <div>
            <h1 className="my-2 text-6xl font-bold">Tyce</h1>
            <p className="my-2 text-2xl">Sell more, Win more.</p>
          </div>
        </div>
        <p className="text-3xl font-light leading-snug">
          A sales content platform,<br />
          with you every step of your<br />
          sales journey.
        </p>
      </div>
      {/* Right side - Sign Up form */}
      <div className="flex w-1/2 items-center justify-center">
        <div className="w-96">
          <h2 className="mb-2 text-3xl font-semibold">Sign Up</h2>
          <p className="mb-8 text-sm text-gray-400">
            Already have an account? <Link href="/signin" className="text-blue-500 hover:underline">Sign In</Link>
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
                className="h-12 w-full rounded-lg border-0 bg-white px-4 text-black shadow-sm ring-0 focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. adam@example.com"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="password" className="block text-base">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 w-full rounded-lg border-0 bg-white px-4 pr-12 text-black shadow-sm ring-0 focus:ring-2 focus:ring-blue-500"
                  placeholder="Create a strong password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-md bg-blue-600 px-4 py-2 text-md font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Create Account
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}