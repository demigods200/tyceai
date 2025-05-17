import Link from "next/link"
import { IconArrowLeft } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import ForgotPasswordForm from "./forgot-password-form"
import TyceIcon from "@/components/shared/tyce-icon"

export default function ForgotPassword() {
  return (
    <div className="w-full md:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col w-full max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>

        <Button variant="link" size="sm" className="font-semibold mb-2 pl-1 pr-2 h-8 max-w-min gap-1" asChild>
          <Link href="/signin">
            <IconArrowLeft />
            Back
          </Link>
        </Button>

        <h1 className="text-xl font-medium text-[#333333] mb-2">Forgot your password</h1>
        <p className="text-sm text-[#4f4f4f] mb-6">Enter your email associated with the account</p>
        <ForgotPasswordForm />
      </div>
    </div>
  )
}
