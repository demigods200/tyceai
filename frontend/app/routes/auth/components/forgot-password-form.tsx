import * as Sentry from "@sentry/react-router"
import { IconLoader2, IconMail } from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase/client"

export default function ForgotPasswordForm() {
  const { toast } = useToast()
  
  const { mutate, error, isPending, isError } = useMutation({
    async mutationFn(formData: FormData) {
      const email = formData.get("email")!.toString()
      const supabase = createClient()
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/reset",
      })
      if (error) {
        Sentry.captureException(error)
        throw error
      }
    },
    onSuccess: () => {
      toast({
        title: "Email Sent",
        description: "Reset password email has been sent, please check your inbox",
      })
    },
  })

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        mutate(formData)
      }}>
      {isError && <p className="text-center mb-3 text-red-500 bg-red-100 py-2 rounded-xl">{error.message}</p>}
      <div className="space-y-5">
        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm text-[#4f4f4f]">
            Email
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <IconMail size={18} className="text-[#828282]" />
            </div>
            <Input
              type="email"
              id="email"
              name="email"
              placeholder="Enter email address..."
              required
              className="pl-10 pr-3 py-3"
            />
          </div>
        </div>
      </div>
      <Button variant="primary" className="mt-6" disabled={isPending}>
        {isPending && <IconLoader2 className="animate-spin" />}
        Send
      </Button>
    </form>
  )
}