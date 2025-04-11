import { cookies } from "next/headers"
import Image from "next/image"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconArrowLeft, IconPhotoCancel } from "@tabler/icons-react"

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
    <div className="flex h-screen">
      <div className="w-full md:w-2/5 flex flex-col p-10 md:p-16">
        <div className="mb-6">
          <Image src="/tyce-logo.svg" alt="Tyce Logo" width={30} height={30} className="cursor-pointer" />
        </div>

        <Button variant="ghost" size="sm" className="font-semibold mb-2 pl-1 pr-2 h-8 max-w-min gap-1">
          <IconArrowLeft />
          Back
        </Button>

        <h1 className="text-xl font-medium text-[#333333] mb-2">Verify your email</h1>
        <p className="text-sm text-[#4f4f4f] mb-6">
          Enter the verification code we sent to your email at tony903212@gmail.com
        </p>
        <VerifyForm />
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
