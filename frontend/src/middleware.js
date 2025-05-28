import { NextResponse } from "next/server"
import * as Sentry from "@sentry/nextjs"
import { createMiddlewareClient } from "@supabase/auth-helpers-nextjs"

export async function middleware(req) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (session?.user) {
    Sentry.setUser({
      id: session.user.id,
      // Only add additional fields that are necessary for debugging
    })
  } else {
    Sentry.setUser(null) // Clear user data when not authenticated
  }

  // Authentication-protected routes
  const protectedRoutes = ["/", "/workspace", "/files", "/profile"]
  const isProtectedRoute = protectedRoutes.some((route) => req.nextUrl.pathname === route)

  // If no session and trying to access protected routes, redirect to /signin
  if (!session && isProtectedRoute) {
    return NextResponse.redirect(new URL("/signin", req.url))
  }

  return res
}

// Ensure the middleware is only called for relevant paths.
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
}
