import { cookies } from "next/headers"
import Link from "next/link"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconArrowLeft } from "@tabler/icons-react"

import TyceIcon from "@/components/shared/tyce-icon"
import { Button } from "@/components/ui/button"
import VerifyForm from "./verify-form"

export default async function Verify({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const supabase = createServerComponentClient({ cookies })
  const userResponse = await supabase.auth.getUser()
  const userInfo = userResponse.data.user
  const { email = "" } = await searchParams

  if (userInfo) {
    redirect("/")
  }

  if (!email) {
    redirect("/signup")
  }

  return (
    <div className="w-full md:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col w-full max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>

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
