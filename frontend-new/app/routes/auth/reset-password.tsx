import { IconArrowLeft } from "@tabler/icons-react"

import TyceIcon from "@/components/shared/tyce-icon"
import { Button } from "@/components/ui/button"
import ResetPasswordForm from "./components/reset-password-form"
import { Link, useLocation, useNavigate } from "react-router"

export default function ResetPassword() {
  const navigate = useNavigate()
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const code = searchParams.get("code")
  if (!code) {
    navigate("/signin", { replace: true })
  }

  return (
    <div className="w-full md:w-1/2 flex flex-col p-10 md:p-16">
      <div className="flex flex-col w-full max-w-lg mx-auto justify-center min-h-screen relative -top-30">
        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>

        <Button variant="ghost" size="sm" className="font-semibold mb-2 pl-1 pr-2 h-8 max-w-min gap-1" asChild>
          <Link to="/signin">
            <IconArrowLeft />
            Back
          </Link>
        </Button>

        <h1 className="text-xl font-medium text-[#333333] mb-2">Reset your password</h1>
        <ResetPasswordForm />
      </div>
    </div>
  )
}
