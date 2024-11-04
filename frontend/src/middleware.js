import { createMiddlewareClient } from "@supabase/auth-helpers-nextjs"
import { NextResponse } from "next/server"

export async function middleware(req) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  // Authentication-protected routes
  const protectedRoutes = ['/home', '/chat', '/editor']
  const isProtectedRoute = protectedRoutes.some(route => 
    req.nextUrl.pathname.startsWith(route)
  )

  // If no session and trying to access protected routes, redirect to /signin
  if (!session && isProtectedRoute) {
    return NextResponse.redirect(new URL("/signin", req.url))
  }

  if (req.nextUrl.pathname === "/") {
    return NextResponse.redirect(new URL("/home", req.url))
  }

  return res
}

export const config = {
  matcher: [
    '/',
    '/home',
    '/chat',
    '/editor',
    '/signin',
    '/signup'
  ]
}
