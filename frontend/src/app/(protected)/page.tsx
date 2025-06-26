import { Suspense } from "react"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import ComposeMessage from "@/components/chat/compose-message"
import Features from "./features"

export default async function Home() {
  const supabase = createServerComponentClient({ cookies })
  const userResponse = await supabase.auth.getUser()
  const userInfo = userResponse.data.user
  if (!userInfo) {
    redirect("/signin")
  }
  let salutation = "Hello"
  const name = userInfo.user_metadata?.name?.split(" ")?.at(0) ?? ""
  if (name) {
    salutation += ` ${name}`
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-4xl">
        <h1 className="mb-16 text-center text-3xl font-semibold text-[#08091b]">
          {salutation}, how can I help you today?
        </h1>

        <Features />
        <Suspense>
          <ComposeMessage placeholder="Ask Tyce a question or generate a document." />
        </Suspense>
      </div>
    </div>
  )
}
