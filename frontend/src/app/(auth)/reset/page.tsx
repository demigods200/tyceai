import Link from "next/link"
import { redirect } from "next/navigation"
import { IconArrowLeft } from "@tabler/icons-react"

import TyceIcon from "@/components/shared/tyce-icon"
import { Button } from "@/components/ui/button"
import ResetPasswordForm from "./reset-password-form"

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ code: string }> }) {
  const { code } = await searchParams
  if (!code) {
    redirect("/signin")
  }

  return (
    <div className="w-full md:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col w-full max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>

        <Button variant="ghost" size="sm" className="font-semibold mb-2 pl-1 pr-2 h-8 max-w-min gap-1" asChild>
          <Link href="/signin">
            <IconArrowLeft />
            Back
          </Link>
        </Button>

        <h1 className="text-xl font-medium text-[#333333] mb-2">Verify your email</h1>
        <p className="text-sm text-[#4f4f4f] mb-6">Enter the verification code we sent to your email</p>
        <ResetPasswordForm />
      </div>
    </div>
  )
}
