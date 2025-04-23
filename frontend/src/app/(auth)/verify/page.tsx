import { cookies } from "next/headers"
import Image from "next/image"
import Link from "next/link"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconArrowLeft } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import VerifyForm from "./verify-form"

export default async function Verify({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const supabase = createServerComponentClient({ cookies })
  const userResponse = await supabase.auth.getUser()
  const userInfo = userResponse.data.user
  if (userInfo) {
    redirect("/")
  }

  const { email = "" } = await searchParams

  if (!email) {
    redirect("/signup")
  }

  return (
    <div className="w-full lg:w-2/5 flex flex-col p-10 md:p-16">
      <div className="flex flex-col w-full max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <div className="mb-6">
          <Link href="/">
            <Image src="/tyce-logo-blue.svg" alt="Tyce Logo" width={40} height={40} />
          </Link>
        </div>

        <Button variant="ghost" size="sm" className="font-semibold mb-4 pl-1 pr-2 h-8 max-w-min gap-1" asChild>
          <Link href="/signup">
            <IconArrowLeft />
            Back
          </Link>
        </Button>

        <h1 className="text-xl font-medium text-[#333333] mb-2">Verify your email</h1>
        <p className="text-sm text-[#4f4f4f] mb-6">
          Enter the 6-digit verification code we sent to{" "}
          <span className="font-semibold">{decodeURIComponent(email)}</span>
        </p>
        <VerifyForm email={decodeURIComponent(email)} />
      </div>
    </div>
  )
}
