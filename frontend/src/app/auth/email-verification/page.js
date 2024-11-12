"use client"

import { useSearchParams, useRouter } from "next/navigation"
import { Suspense } from "react"

// Create a component for the verification content
function VerificationContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const status = searchParams.get("status")
  const message = searchParams.get("message")

  const handleContinue = () => {
    router.push("/home")
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white p-4">
      {status === "success" ? (
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Email Verification Successful!</h1>
          <p className="mb-6 text-gray-300">
            Your email has been successfully verified. You can now continue to the application.
          </p>
          <button
            onClick={handleContinue}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
            Access Tyce
          </button>
        </div>
      ) : (
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-500 mb-4">Verification Failed</h1>
          <p className="text-red-400 mb-6">
            {decodeURIComponent(message || "Something went wrong during verification")}
          </p>
          <button
            onClick={() => router.push("/signup")}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
            Back to Sign Up
          </button>
        </div>
      )}
    </div>
  )
}

// Main component with Suspense boundary
export default function EmailVerification() {
  return (
    <Suspense fallback={
      <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white">
        Loading...
      </div>
    }>
      <VerificationContent />
    </Suspense>
  )
}
