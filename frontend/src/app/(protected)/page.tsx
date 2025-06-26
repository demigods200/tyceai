import { Suspense } from "react"
import { cookies } from "next/headers"
import Link from "next/link"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconFileDescriptionFilled, IconTemplate } from "@tabler/icons-react"

import ComposeMessage from "@/components/chat/compose-message"
import { cn } from "@/lib/utils"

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

  const features = [
    {
      title: "Draft a document",
      description: "Create a document from scratch",
      icon: IconFileDescriptionFilled,
      link: "/workspace?mode=editor",
      enabled: true,
    },
    {
      title: "Generate from template",
      description: "Begin with a ready-made template.",
      icon: IconTemplate,
      link: "/",
      enabled: false,
    },
  ]

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-4xl">
        <h1 className="mb-16 text-center text-3xl font-semibold text-[#08091b]">
          {salutation}, how can I help you today?
        </h1>

        <div className="mb-32 grid grid-cols-1 gap-6 md:grid-cols-2 w-4/5 mx-auto">
          {features.map((feature) => (
            <Link
              prefetch
              href={feature.link}
              key={feature.title}
              className={cn(
                "relative flex flex-col items-center rounded-lg border border-[#f2f2f2] p-8 shadow-sm transition-all ",
                feature.enabled
                  ? "cursor-pointer bg-gradient-to-l from-white to-[#FCFCFD] hover:shadow-md"
                  : "bg-[#f5f5f5]",
              )}>
              {!feature.enabled && (
                <>
                  <div className="absolute right-0 top-0 rounded-bl-xl rounded-tr-lg bg-[#e7ddff] px-3 py-1 text-xs font-semibold text-[#7746e8]">
                    Coming Soon
                  </div>
                  <div className="absolute inset-0 bg-gray-200/10"></div>
                </>
              )}
              <feature.icon
                className={cn("size-24 mb-6", feature.enabled ? "text-white drop-shadow-md" : "text-[#d6d6d6]")}
              />
              <h2 className={cn("mb-1 text-base font-semibold", feature.enabled ? "text-[#08091b]" : "text-[#9e9fb1]")}>
                {feature.title}
              </h2>
              <p className="text-center text-sm text-[#9d9eb2]">{feature.description}</p>
            </Link>
          ))}
        </div>
        <Suspense>
          <ComposeMessage placeholder="Ask Tyce a question or generate a document." />
        </Suspense>
      </div>
    </div>
  )
}
