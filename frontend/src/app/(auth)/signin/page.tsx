import { cookies } from "next/headers"
import Image from "next/image"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconPhotoCancel } from "@tabler/icons-react"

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
    <div className="flex h-screen">
      <div className="w-full md:w-2/5 flex flex-col justify-center p-10 md:p-16 min-h-screen relative -top-30">
        <div className="mb-6">
          <Image src="/tyce-logo-blue.svg" alt="Tyce Logo" width={40} height={40} className="rounded-lg" />
        </div>

        <h1 className="text-2xl font-semibold text-[#333333] mb-2">Welcome back to Tyce</h1>
        <p className="text-md text-[#4f4f4f] mb-8">
          Don&apos;t have an account?{" "}
          <a href="/signup" className="text-[#333333] font-semibold underline">
            Sign Up
          </a>
        </p>

        <SigninWithGoogle>Sign in with Google</SigninWithGoogle>

        <div className="flex items-center my-6">
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
          <span className="px-4 text-sm text-[#828282]">OR</span>
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
        </div>

        <SigninForm />
      </div>

      <div className="hidden md:flex md:w-3/5 bg-[#f2f2f2] flex-col items-center justify-center p-16 relative">
        <div className="max-w-md flex flex-col items-center">
          <div className="mb-6 relative">
            <IconPhotoCancel />
          </div>
          <p className="text-center text-[#4f4f4f]">
            Lorem ipsum dolor sit amet consectetur. Eget in dis malesuada sit sit lacus lacinia lectus elementum.
          </p>
        </div>

        <div className="absolute bottom-10 flex space-x-2">
          <div className="w-6 h-1.5 rounded-full bg-[#333333]"></div>
          <div className="w-1.5 h-1.5 rounded-full bg-[#bdbdbd]"></div>
          <div className="w-1.5 h-1.5 rounded-full bg-[#bdbdbd]"></div>
        </div>
      </div>
    </div>
  )
}
