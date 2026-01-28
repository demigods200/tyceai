import { getOrganizationUsers } from "@/services/allServices"
import { redirect } from "react-router"

import FileManager from "@/components/file-manager/file-manager"
import { getQueryClient } from "@/lib/query-client"
import type { Route } from "./+types/files"

export async function clientLoader({ request }: Route.LoaderArgs) {
  const queryClient = getQueryClient()
  const url = new URL(request.url)
  const pathname = url.pathname

  // Fetch organization users - will be cached and available immediately
  const orgUsersData = await queryClient.fetchQuery({
    queryKey: ["organization-users"],
    queryFn: getOrganizationUsers,
  })

  // Check if user is trying to access shared-drives
  const isAccessingSharedDrives = pathname.includes("/files/shared-drives")
  const hasOrganization = (orgUsersData?.users?.length ?? 0) > 0

  // Redirect to /files if trying to access shared-drives without organization
  if (isAccessingSharedDrives && !hasOrganization) {
    throw redirect("/files")
  }

  return null
}

export default function Files(_props: Route.ComponentProps) {
  return (
    <div className="container mx-auto">
      <FileManager />
    </div>
  )
}
