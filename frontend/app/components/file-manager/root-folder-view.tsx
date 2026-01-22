import { IconFolder, IconUsers } from "@tabler/icons-react"
import { useNavigate } from "react-router"

import { cn } from "@/lib/utils"

type RootFolderViewProps = {
  navigate: ReturnType<typeof useNavigate>
}

export default function RootFolderView({ navigate }: RootFolderViewProps) {
  return (
    <main>
      <div
        role="list"
        className="flex flex-col relative rounded-2xl bg-white py-2 border border-zinc-200 gap-3 focus-visible:outline-none">
        {/* Table Header */}
        <div className="grid grid-cols-[3fr_1fr_0.5fr_50px] gap-6 items-center p-3 border-b border-neutral-200 mx-6">
          <div className="text-[#4f4f4f] text-sm font-medium flex items-center gap-2 underline-offset-4 whitespace-nowrap">
            Name
          </div>
          <div className="text-[#4f4f4f] text-sm font-medium flex items-center gap-2 underline-offset-4 whitespace-nowrap">
            Last updated
          </div>
          <div className="text-[#4f4f4f] text-sm font-medium">File size</div>
          <div className="w-10"></div>
        </div>

        {/* My Documents Folder */}
        <div
          role="listitem"
          className={cn(
            "grid grid-cols-[3fr_1fr_0.5fr_50px] gap-6 items-center py-3 px-2 mx-6 rounded-lg select-none cursor-pointer transition-colors hover:bg-[#f2f2f2]",
          )}
          onDoubleClick={() => {
            navigate("/files?view=documents", { replace: true })
          }}>
          <div className="place-items-center flex align-center gap-6 @container">
            <div className="size-12 min-w-12 flex items-center justify-center rounded-md [&_svg]:size-5 [&_svg]:text-primary bg-[#EAF2FF]">
              <IconFolder />
            </div>
            <span className="text-[#08091B] truncate max-w-[100cqi]" title="My Documents">
              Personal
            </span>
          </div>
          <div className="text-[#08091B]">—</div>
          <div className="text-[#08091B]">—</div>
          <div className="flex gap-2 items-center">
            <span className="size-5 px-2.5" />
          </div>
        </div>

        {/* Shared Drives Folder */}
        <div
          role="listitem"
          className={cn(
            "grid grid-cols-[3fr_1fr_0.5fr_50px] gap-6 items-center py-3 px-2 mx-6 rounded-lg select-none cursor-pointer transition-colors hover:bg-[#f2f2f2]",
          )}
          onDoubleClick={() => {
            navigate("/files/shared-drives")
          }}>
          <div className="place-items-center flex align-center gap-6 @container">
            <div className="size-12 min-w-12 flex items-center justify-center rounded-md [&_svg]:size-5 [&_svg]:text-primary bg-[#EAF2FF]">
              <IconUsers />
            </div>
            <span className="text-[#08091B] truncate max-w-[100cqi]" title="Shared Drives">
              Shared Drives
            </span>
          </div>
          <div className="text-[#08091B]">—</div>
          <div className="text-[#08091B]">—</div>
          <div className="flex gap-2 items-center">
            <span className="size-5 px-2.5" />
          </div>
        </div>
      </div>
    </main>
  )
}
