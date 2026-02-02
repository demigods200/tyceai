import { getOrganizationUsers } from "@/services/allServices"
import { IconFolder, IconUsers } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { toast } from "sonner"

import { DRIVES } from "@/lib/constants"
import { cn } from "@/lib/utils"

export default function RootFolderView() {
  const navigate = useNavigate()

  const { data: orgUsersData, isLoading } = useQuery({
    queryKey: ["organization-users"],
    queryFn: getOrganizationUsers,
  })

  const hasOrganization = !isLoading && (orgUsersData?.users?.length ?? 0) > 0
  const memberCount = isLoading ? "—" : (orgUsersData?.users?.length ?? 0)

  const formatMemberCount = (count: number | string): string => {
    if (count === "—") return count
    const numCount = typeof count === "string" ? parseInt(count, 10) : count
    if (numCount === 0) return "No members"
    if (numCount === 1) return "1 member"
    return `${numCount} members`
  }

  const handleSharedDrivesClick = () => {
    if (isLoading) {
      return
    }

    if (hasOrganization) {
      navigate("/files/shared-drives")
    } else {
      toast.info("Shared Drives is currently available only for company email accounts.", { duration: 5000 })
    }
  }

  return (
    <main>
      <div
        role="list"
        className="flex flex-col relative rounded-2xl bg-white py-2 border border-zinc-200 gap-3 focus-visible:outline-none">
        {/* Table Header */}
        <div className="grid grid-cols-[3fr_1fr_0.5fr_0.5fr_50px] gap-6 items-center p-3 border-b border-neutral-200 mx-6">
          <div className="text-[#4f4f4f] text-sm font-medium flex items-center gap-2 underline-offset-4 whitespace-nowrap">
            Name
          </div>
          <div className="text-[#4f4f4f] text-sm font-medium flex items-center gap-2 underline-offset-4 whitespace-nowrap">
            Last updated
          </div>
          <div className="text-[#4f4f4f] text-sm font-medium">File size</div>
          <div className="text-[#4f4f4f] text-sm font-medium">Members</div>
          <div className="w-10"></div>
        </div>

        {/* My Documents Folder */}
        <div
          role="listitem"
          className={cn(
            "grid grid-cols-[3fr_1fr_0.5fr_0.5fr_50px] gap-6 items-center py-3 px-2 mx-6 rounded-lg select-none cursor-pointer transition-colors hover:bg-[#f2f2f2]",
          )}
          onDoubleClick={() => {
            navigate("/files/personal")
          }}>
          <div className="place-items-center flex align-center gap-6 @container">
            <div className="size-12 min-w-12 flex items-center justify-center rounded-md [&_svg]:size-5 [&_svg]:text-primary bg-[#EAF2FF]">
              <IconFolder />
            </div>
            <span className="text-[#08091B] truncate max-w-[100cqi]" title={DRIVES.PERSONAL.name}>
              {DRIVES.PERSONAL.name}
            </span>
          </div>
          <div className="text-[#08091B]">—</div>
          <div className="text-[#08091B]">—</div>
          <div className="text-[#08091B]">{formatMemberCount(1)}</div>
          <div className="flex gap-2 items-center">
            <span className="size-5 px-2.5" />
          </div>
        </div>

        {/* Shared Drives Folder */}
        <div
          role="listitem"
          className={cn(
            "grid grid-cols-[3fr_1fr_0.5fr_0.5fr_50px] gap-6 items-center py-3 px-2 mx-6 rounded-lg select-none",
            isLoading
              ? "cursor-default"
              : hasOrganization
                ? "cursor-pointer transition-colors hover:bg-[#f2f2f2]"
                : "cursor-pointer transition-colors hover:bg-[#f2f2f2] opacity-75",
          )}
          onDoubleClick={handleSharedDrivesClick}>
          <div className="place-items-center flex align-center gap-6 @container">
            <div className="size-12 min-w-12 flex items-center justify-center rounded-md [&_svg]:size-5 [&_svg]:text-primary bg-[#EAF2FF]">
              <IconUsers />
            </div>
            <span className="text-[#08091B] truncate max-w-[100cqi]" title={DRIVES.SHARED.name}>
              {DRIVES.SHARED.name}
            </span>
          </div>
          <div className="text-[#08091B]">—</div>
          <div className="text-[#08091B]">—</div>
          <div className="text-[#08091B]">{formatMemberCount(memberCount)}</div>
          <div className="flex gap-2 items-center">
            <span className="size-5 px-2.5" />
          </div>
        </div>
      </div>
    </main>
  )
}
