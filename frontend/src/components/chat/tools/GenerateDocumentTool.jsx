import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { DocumentsIcon } from "metal-icons/24/outline"

import { Button } from "@/components/ui/button"
import { ArrowUpRightFromCircle } from "lucide-react"

export default function GenerateDocumentTool({ name, args, content }) {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()

  return (
    <div className="flex items-center gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <div className="capitalize">
        <DocumentsIcon />
      </div>
      <div className="flex items-center gap-2">
        Generating Document
        <Button
          size="icon"
          variant="ghost"
          onClick={() => {
            const queryString = new URLSearchParams(searchParams.toString())
            queryString.set("documentUrl", content.split("/").slice(1).join("/"))
            queryString.set("isEditorVisible", "true")
            router.replace(pathname + "?" + queryString.toString())
          }}>
          <ArrowUpRightFromCircle />
        </Button>
      </div>
    </div>
  )
}
