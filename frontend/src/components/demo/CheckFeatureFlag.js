import { useUserRole } from "@/hooks/use-user-role"

export function CheckFeatureFlag({ children, eligibleRoles = [] }) {
  const userRole = useUserRole()
  return eligibleRoles.includes(userRole) ? children : null
}
