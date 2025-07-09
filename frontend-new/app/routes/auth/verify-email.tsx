import type { Route } from "./+types/verify-email"

import { IconArrowLeft } from "@tabler/icons-react"

import TyceIcon from "@/components/icons/tyce-icon"
import { Button } from "@/components/ui/button"
import VerifyForm from "./components/verify-email-form"
import { Link, redirect, useLocation } from "react-router"
import { createClient } from "@/lib/supabase/server"

export async function loader({ request } : Route.LoaderArgs) {
  const { supabase } = createClient(request)
  const currentUser = await supabase.auth.getUser()
  const userInfo = currentUser.data.user

  if (userInfo) {
    throw redirect("/")
  }

  const email = new URL(request.url).searchParams.get("email")

  if (!email) {
    throw redirect("/signup")
  }
}

export default function VerifyEmail(_props: Route.ComponentProps) {
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const email = searchParams.get("email")!

  return (
    <div className="w-full md:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col w-full max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>

        <Button variant="ghost" size="sm" className="font-semibold mb-4 pl-1 pr-2 h-8 max-w-min gap-1" asChild>
          <Link to="/signup">
            <IconArrowLeft />
            Back
          </Link>
        </Button>

        <h1 className="text-xl font-medium text-[#333333] mb-2">Verify your email</h1>
        <p className="text-sm text-[#4f4f4f] mb-6">
          Enter the 6-digit verification code we sent to{" "}
          <span className="font-semibold">{decodeURIComponent(email)}</span>
        </p>
        <VerifyForm email={decodeURIComponent(email)} />
      </div>
    </div>
  )
}
