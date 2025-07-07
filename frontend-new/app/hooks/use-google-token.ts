import { useQuery } from "@tanstack/react-query"

import apiClient from "@/lib/ky"
import useUser from "./use-user"

export default function useGoogleToken() {
  const user = useUser()
  const { data } = useQuery({
    queryKey: ["google", "token"],
    queryFn: () => apiClient.get("google/token").json<{ access_token: string }>(),
    enabled: Boolean(user),
    throwOnError: true,
  })

  return data?.access_token
}
