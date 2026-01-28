import { getOrganizationUsers } from "@/services/allServices"

import FileManager from "@/components/file-manager/file-manager"
import { getQueryClient } from "@/lib/query-client"
import type { Route } from "./+types/files"

export async function clientLoader() {
  const queryClient = getQueryClient()

  // Prefetch organization users - will be cached and available immediately
  await queryClient.prefetchQuery({
    queryKey: ["organization-users"],
    queryFn: getOrganizationUsers,
  })

  return null
}

export default function Files(_props: Route.ComponentProps) {
  return (
    <div className="container mx-auto">
      <FileManager />
    </div>
  )
}
