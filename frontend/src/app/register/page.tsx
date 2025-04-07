import Image from "next/image"
import Link from "next/link"
import { IconEye, IconLockPassword, IconMail, IconPhotoCancel, IconPhotoOff } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function Register() {
  return (
    <div className="flex h-screen">
      <div className="w-full md:w-2/5 flex flex-col p-10 md:p-16">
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

        <Button variant="outline">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M17.64 9.20455C17.64 8.56636 17.5827 7.95273 17.4764 7.36364H9V10.845H13.8436C13.635 11.97 13.0009 12.9232 12.0477 13.5614V15.8195H14.9564C16.6582 14.2527 17.64 11.9455 17.64 9.20455Z"
              fill="#4285F4"
            />
            <path
              d="M9 18C11.43 18 13.4673 17.1941 14.9564 15.8195L12.0477 13.5614C11.2418 14.1014 10.2109 14.4205 9 14.4205C6.65591 14.4205 4.67182 12.8373 3.96409 10.71H0.957275V13.0418C2.43818 15.9832 5.48182 18 9 18Z"
              fill="#34A853"
            />
            <path
              d="M3.96409 10.71C3.78409 10.17 3.68182 9.59318 3.68182 9C3.68182 8.40682 3.78409 7.83 3.96409 7.29V4.95818H0.957273C0.347727 6.17318 0 7.54773 0 9C0 10.4523 0.347727 11.8268 0.957273 13.0418L3.96409 10.71Z"
              fill="#FBBC05"
            />
            <path
              d="M9 3.57955C10.3214 3.57955 11.5077 4.03364 12.4405 4.92545L15.0218 2.34409C13.4632 0.891818 11.4259 0 9 0C5.48182 0 2.43818 2.01682 0.957275 4.95818L3.96409 7.29C4.67182 5.16273 6.65591 3.57955 9 3.57955Z"
              fill="#EA4335"
            />
          </svg>
          <span className="text-[#4f4f4f] text-sm font-semibold">Sign up with Google</span>
        </Button>

        <div className="flex items-center my-6">
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
          <span className="px-4 text-sm text-[#828282]">OR</span>
          <div className="flex-1 h-px bg-[#e0e0e0]"></div>
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="email" className="block text-sm text-[#4f4f4f]">
              Email
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <IconMail size={18} className="text-[#828282]" />
              </div>
              <Input type="email" id="email" placeholder="Enter email address..." className="pl-10 pr-3 py-3" />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-sm text-[#4f4f4f]">
              Create Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <IconLockPassword size={18} className="text-[#828282]" />
              </div>
              <Input type="password" id="password" placeholder="Enter your password..." className="px-10" />
              <Button
                size="icon"
                variant="ghost"
                className="size-8 aspect-square absolute right-0 top-1/2 -translate-y-1/2 mr-2">
                <IconEye size={18} className="text-[#828282]" />
              </Button>
            </div>
          </div>
        </div>

        <Button className="mt-6">Next</Button>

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
