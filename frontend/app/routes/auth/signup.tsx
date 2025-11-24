import * as Sentry from "@sentry/react-router"
import { Link, redirect } from "react-router"

import TyceIcon from "@/components/icons/tyce-icon"
import { Button } from "@/components/ui/button"
import apiClient from "@/lib/ky"
import { createClient } from "@/lib/supabase/client"
import type { Route } from "./+types/signup"
import GoogleAuth from "./components/google-auth"
import SignupForm from "./components/signup-form"

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const url = new URL(request.url)
  const promoCode = url.searchParams.get("promoCode") ?? ""
  const supabase = createClient()
  const currentUser = await supabase.auth.getUser()
  if (!currentUser.data.user) {
    return
  }
  try {
    await apiClient.get("user/", {
      searchParams: {
        promo_code: promoCode,
      },
    })
  } catch (error) {
    Sentry.captureException(error)
    console.error("Failed to create user in database:", error)
  }

  localStorage.setItem("onboarding", "true")
  await new Promise((resolve) => setTimeout(resolve, 200))
  throw redirect("/workspace?mode=both") // onboarding document will be opened in /workspace
}

export default function SignUp(_props: Route.ComponentProps) {
  return (
    <div className="w-full md:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>

        <h1 className="text-2xl font-semibold text-[#333333] mb-2">Let&apos;s create your Tyce account</h1>
        <p className="text-md text-[#4f4f4f] mb-8">
          Already a member?{" "}
          <Link to="/signin" className="text-[#333333] font-semibold underline">
            Sign in
          </Link>
        </p>

        <GoogleAuth>Sign up with Google</GoogleAuth>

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
