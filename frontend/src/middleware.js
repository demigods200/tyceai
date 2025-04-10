import { NextResponse } from "next/server"
import { createMiddlewareClient } from "@supabase/auth-helpers-nextjs"

export async function middleware(req) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  // Authentication-protected routes
  const protectedRoutes = ["/", "/chat-editor", "/knowledge-base", "/templates", "/new", "/settings"]
  const isProtectedRoute = protectedRoutes.some((route) => req.nextUrl.pathname.startsWith(route))

  // If no session and trying to access protected routes, redirect to /signin
  if (!session && isProtectedRoute) {
    return NextResponse.redirect(new URL("/signin", req.url))
  }

  return res
}
