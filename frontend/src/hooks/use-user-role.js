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
    supabase.auth.startAutoRefresh()
    async function getUser() {
      const {
        data: {
          session: { user },
        },
        error,
      } = await supabase.auth.getSession()
      if (error) {
        console.error("Error fetching user:", error.message)
        return
      }
      setRole(user?.user_metadata?.role || USER_ROLES.REGULAR_USER)
    }

    getUser()
    return () => {
      supabase.auth.stopAutoRefresh()
    }
  }, [supabase])

  return role
}

export { USER_ROLES, useUserRole }
