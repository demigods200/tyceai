import { cookies } from "next/headers"
import Image from "next/image"
import Link from "next/link"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import SigninWithGoogle from "../login/signin-with-google"
import RegisterForm from "./register-form"

export default async function Register() {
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

        <h1 className="text-2xl font-medium text-[#333333] mb-2">Let&apos;s create your Tyce account</h1>
        <p className="text-sm text-[#4f4f4f] mb-8">
          Already a member?{" "}
          <Link href="/login" className="text-[#333333] font-medium underline">
            Login
          </Link>
        </p>

        <SigninWithGoogle>Sign up with Google</SigninWithGoogle>

        <div className="flex items-center my-6">
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
          <span className="px-4 text-sm text-[#828282]">OR</span>
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
        </div>

        <RegisterForm />

        <p className="mt-4 text-sm text-[#828282]">
          By clicking on “Next” or “Sign up with google” you agree to{" "}
          <Link href="#" className="text-[#333333]">
            Terms of use
          </Link>{" "}
          and acknowledge you have ready and understand our{" "}
          <Link href="#" className="text-[#333333]">
            Privacy Policy
          </Link>
        </p>
      </div>
    </div>
  )
}
