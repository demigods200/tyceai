import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import axios from "axios"

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
})

apiClient.interceptors.request.use(async (config) => {
  try {
    const supabase = createClientComponentClient()
    const session = await supabase.auth.getSession()
    if (!session.data.session) {
      return config
    }
    config.headers.setAuthorization(`Bearer ${session.data.session.access_token}`)
    return config
  } catch (e) {
    return config
  }
})
