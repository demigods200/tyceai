import { cookies } from "next/headers"
import Image from "next/image"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconArrowLeft } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import VerifyForm from "./verify-form"

export default async function Verify() {
  const supabase = createServerComponentClient({ cookies })
  const userResponse = await supabase.auth.getUser()
  const userInfo = userResponse.data.user
  if (userInfo) {
    redirect("/")
  }

  return (
    <div className="w-full md:w-2/5 flex flex-col p-10 md:p-16">
      <div className="flex flex-col w-lg mx-auto">
        <div className="mb-6">
          <Image src="/tyce-logo.svg" alt="Tyce Logo" width={30} height={30} className="cursor-pointer" />
        </div>

        <Button variant="ghost" size="sm" className="font-semibold mb-2 pl-1 pr-2 h-8 max-w-min gap-1">
          <IconArrowLeft />
          Back
        </Button>

        <h1 className="text-xl font-medium text-[#333333] mb-2">Verify your email</h1>
        <p className="text-sm text-[#4f4f4f] mb-6">Enter the verification code we sent to your email</p>
        <VerifyForm />
      </div>
    </div>
  )
}
