import { useEffect, useState } from "react"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

const USER_ROLES = {
  DEMO_USER: "demo",
  REGULAR_USER: "regular",
  DEVELOPER_USER: "developer",
}

function useUserRole() {
  const supabase = createClientComponentClient()
  const [role, setRole] = useState(null)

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
          setRole(session?.user?.user_metadata?.role || USER_ROLES.REGULAR_USER)
        }
      } catch (error) {
        console.error("Error in getUser:", error)
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setRole(session?.user?.user_metadata?.role || USER_ROLES.REGULAR_USER)
      }
    })

    getUser()

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, [supabase])

  return role
}

export { USER_ROLES, useUserRole }
