import { useEffect, useState } from "react"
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
          return
        }

        if (mounted) {
          setUser(session?.user)
        }
      } catch (error) {
        console.error("Error in getUser:", error)
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user)
      }
    })

    getUser()

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, [supabase])

  return user ?? {}
}
