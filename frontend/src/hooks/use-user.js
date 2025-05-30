import { useEffect, useState } from "react"
import * as Sentry from "@sentry/nextjs"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

/**
 * @returns {import("@supabase/auth-helpers-nextjs").User}
 */
export default function useUser() {
  const supabase = createClientComponentClient()
  const [user, setUser] = useState(null)

  useEffect(() => {
    let mounted = true

    async function getUser() {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession()
        if (error) {
          console.error("Error fetching user:", error.message)
          if (mounted) Sentry.setUser(null)
          return
        }

        if (mounted) {
          setUser(session?.user)
          Sentry.setUser(session?.user ? { id: session.user.id } : null)
        }
      } catch (error) {
        console.error("Error in getUser:", error)
        if (mounted) Sentry.setUser(null)
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user)
        Sentry.setUser(session?.user ? { id: session.user.id } : null)
      }
    })

    getUser()

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, [supabase])

  return user
}
