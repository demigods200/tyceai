import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs'
import { NextResponse } from 'next/server'

export async function middleware(req) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  // If no session and trying to access protected route, redirect to signin
  if (!session && req.nextUrl.pathname.startsWith('/home')) {
    return NextResponse.redirect(new URL('/signin', req.url))
  }

  // If session exists and on root path, redirect to /home
  if (session && req.nextUrl.pathname === '/') {
    return NextResponse.redirect(new URL('/home', req.url))
  }

  return res
}

export const config = {
  matcher: [
    '/',
    '/home',
    '/home/:path*'
  ]
} 