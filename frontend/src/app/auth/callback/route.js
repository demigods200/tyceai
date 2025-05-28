import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs"

export async function GET(request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get("code")

  if (!code) {
    // Handle missing code parameter
    return NextResponse.redirect(
      `${requestUrl.origin}/auth/email-verification?status=error&message=${encodeURIComponent("Verification code is missing")}`,
    )
  }

  const cookieStore = await cookies()
  const supabase = createRouteHandlerClient({ cookies: () => cookieStore })
  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      return NextResponse.redirect(
        `${requestUrl.origin}/auth/email-verification?status=error&message=${encodeURIComponent(error.message)}`,
      )
    }

    // Verify we actually have a session
    if (!data.session) {
      return NextResponse.redirect(
        `${requestUrl.origin}/auth/email-verification?status=error&message=${encodeURIComponent("Failed to create session")}`,
      )
    }

    // Success case - we have a valid session
    return NextResponse.redirect(`${requestUrl.origin}/auth/email-verification?status=success`)
  } catch {
    return NextResponse.redirect(
      `${requestUrl.origin}/auth/email-verification?status=error&message=${encodeURIComponent("Invalid or expired link")}`,
    )
  }
}
