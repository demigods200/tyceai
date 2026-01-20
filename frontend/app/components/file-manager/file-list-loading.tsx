import { IconDots } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { Button } from "../ui/button"
import { Skeleton } from "../ui/skeleton"

type FileListLoadingProps = {
  count?: number
}

export function FileListLoading({ count = 5 }: FileListLoadingProps) {
  return (
    <>
      {Array.from({ length: count })
        .fill(null)
        .map((_, idx) => (
          <div key={idx} className={cn("grid grid-cols-[3fr_1fr_0.5fr_50px] gap-6 items-center py-3 px-2")}>
            <div className="place-items-center flex align-center gap-6">
              <Button size="icon" variant="secondary" className="rounded-lg [&_svg]:size-5 pointer-events-none" asChild>
                <Skeleton className="rounded-md bg-neutral-300! select-none" />
              </Button>
              <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
            </div>
            <div className="text-[#828282]">
              <Skeleton className="h-5 w-1/4 bg-neutral-300 select-none" />
            </div>
            <div className="text-[#828282]">
              <Skeleton className="h-5 w-16 bg-neutral-300 select-none" />
            </div>
            <div>
              <Button variant="ghost" size="icon" className="text-[#828282] size-5">
                <IconDots className="size-5" />
              </Button>
            </div>
          </div>
        ))}
    </>
  )
}
