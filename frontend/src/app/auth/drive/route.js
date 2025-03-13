import { cookies, headers } from "next/headers"
import { NextResponse } from "next/server"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

/**
 * @param {Request} request
 */
export async function GET(request) {
  const supabase = createServerComponentClient({ cookies })
  const session = await supabase.auth.getSession()
  if (!session.data.session) {
    return NextResponse()
  }
  const reqHeaders = new Headers()
  const nextHeaders = await headers()
  nextHeaders.forEach((val, key) => {
    reqHeaders.set(key, val)
  })
  reqHeaders.set("Authorization", `Bearer ${session.data.session.access_token}`)
  const next = new URL(request.url).searchParams.get("next")
  return fetch(`${process.env.NEXT_PUBLIC_API_URL}/google/?next=${next}`, {
    headers: reqHeaders,
    redirect: "manual",
  })
}
