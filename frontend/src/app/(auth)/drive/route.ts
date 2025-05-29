import { cookies, headers } from "next/headers"
import { NextResponse } from "next/server"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

export async function GET(request: Request) {
  const supabase = createServerComponentClient({ cookies })
  const session = await supabase.auth.getSession()
  if (!session.data.session) {
    return new NextResponse()
  }
  const reqHeaders = new Headers()
  const nextHeaders = await headers()
  nextHeaders.forEach((val, key) => {
    reqHeaders.set(key, val)
  })
  reqHeaders.set("Authorization", `Bearer ${session.data.session.access_token}`)
  const url = new URL(request.url.split("next=").at(1))
  url.searchParams.set("drive", "")
  console.log({ url })
  return fetch(`${process.env.NEXT_PUBLIC_API_URL}/google/?next=${url}`, {
    headers: reqHeaders,
    redirect: "manual",
  })
}
