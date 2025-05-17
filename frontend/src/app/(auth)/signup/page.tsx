import { cookies } from "next/headers"
import Link from "next/link"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import SigninWithGoogle from "../signin/signin-with-google"
import SignupForm from "./signup-form"
import { Button } from "@/components/ui/button"
import TyceIcon from "@/components/shared/tyce-icon"

export default async function Signup() {
  const supabase = createServerComponentClient({ cookies })
  const userResponse = await supabase.auth.getUser()
  const userInfo = userResponse.data.user
  if (userInfo) {
    redirect("/")
  }

  return (
    <div className="w-full md:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>

        <h1 className="text-2xl font-semibold text-[#333333] mb-2">Let&apos;s create your Tyce account</h1>
        <p className="text-md text-[#4f4f4f] mb-8">
          Already a member?{" "}
          <Link href="/signin" className="text-[#333333] font-semibold underline">
            Sign in
          </Link>
        </p>

        <SigninWithGoogle>Sign up with Google</SigninWithGoogle>

        <div className="flex items-center my-6">
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
          <span className="px-4 text-sm text-[#828282]">OR</span>
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
        </div>

        <SignupForm />
      </div>
    </div>
  )
}
