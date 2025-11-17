import ky from "ky"

import { createClient } from "@/lib/supabase/client"

const apiClient = ky.create({
  prefixUrl: "http://localhost:8000", //import.meta.env.VITE_API_URL,
  timeout: 30_000,
  hooks: {
    beforeRequest: [
      async (request) => {
        try {
          const supabase = createClient()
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
