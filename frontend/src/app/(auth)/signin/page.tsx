import { cookies } from "next/headers"
import Image from "next/image"
import Link from "next/link"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import TyceIcon from "@/components/shared/tyce-icon"
import { Button } from "@/components/ui/button"
import SigninForm from "./signin-form"
import SigninWithGoogle from "./signin-with-google"

export default async function Signin() {
  const supabase = createServerComponentClient({ cookies })
  const currentUser = await supabase.auth.getUser()
  const userInfo = currentUser.data.user

  if (userInfo) {
    redirect("/")
  }

  return (
    <div className="w-full md:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>

        <h1 className="text-2xl font-semibold text-[#333333] mb-2">Welcome back to Tyce</h1>
        <p className="text-md text-[#4f4f4f] mb-8">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="text-[#333333] font-semibold underline">
            Sign Up
          </Link>
        </p>

        <SigninWithGoogle>Sign in with Google</SigninWithGoogle>

        <div className="flex items-center my-6">
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
          <span className="px-4 text-sm text-[#828282]">OR</span>
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
        </div>

        <SigninForm />
      </div>
    </div>
  )
}
