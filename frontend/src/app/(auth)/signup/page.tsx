import { cookies } from "next/headers"
import Image from "next/image"
import Link from "next/link"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import SigninWithGoogle from "../signin/signin-with-google"
import SignupForm from "./signup-form"

export default async function Signup() {
  const supabase = createServerComponentClient({ cookies })
  const userResponse = await supabase.auth.getUser()
  const userInfo = userResponse.data.user
  if (userInfo) {
    redirect("/")
  }

  return (
    <div className="w-full lg:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <div className="mb-6">
          <Image src="/tyce-logo-blue.svg" alt="Tyce Logo" width={40} height={40} className="rounded-lg" />
        </div>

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
