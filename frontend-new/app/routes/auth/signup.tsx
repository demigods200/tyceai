import { Link, redirect } from "react-router"

import TyceIcon from "@/components/shared/tyce-icon"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import type { Route } from "./+types/signup"
import GoogleAuth from "./components/google-auth"
import SignupForm from "./components/signup-form"

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase } = createClient(request)
  const currentUser = await supabase.auth.getUser()
  const userInfo = currentUser.data.user

  if (userInfo) {
    throw redirect("/")
  }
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
