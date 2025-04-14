import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import ky from "ky"

const apiClient = ky.create({
  prefixUrl: process.env.NEXT_PUBLIC_API_URL,
  hooks: {
    beforeRequest: [
      async (request) => {
        try {
          const supabase = createClientComponentClient()
          const session = await supabase.auth.getSession()
          if (session.data.session) {
            request.headers.set("Authorization", `Bearer ${session.data.session.access_token}`)
          }
        } catch (e) {
          console.error("Error setting authorization header: ", e)
        }
      },
    ],
  },
})

export default apiClient
