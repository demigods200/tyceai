import { cookies } from "next/headers"
import Link from "next/link"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import { Button } from "@/components/ui/button"

// This filename is a Next.js's file convention for pages that do not exist
export default async function NotFound() {
  const cookieStore = await cookies()
  const supabase = createServerComponentClient({ cookies: () => cookieStore })
  const {
    data: { session },
  } = await supabase.auth.getSession()

  const destination = session ? "/" : "/signin"
  const linkText = session ? "Go to Home page" : "Go to Sign In page"

  return (
    <div className="flex flex-col items-center justify-center min-h-screen text-center px-4">
      <h1 className="text-6xl font-bold text-gray-800 mb-4">404</h1>
      <h2 className="text-2xl font-semibold text-gray-600 mb-2">Page Not Found</h2>
      <p className="text-gray-500 mb-8">Sorry, the page you are looking does not exist.</p>
      <Button asChild>
        <Link href={destination}>{linkText}</Link>
      </Button>
    </div>
  )
}
