import { useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"

export default function useOpenDocument() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const navigate = useCallback(
    (url: string) => {
      const params = new URLSearchParams(searchParams)
      if (!params.get("mode")) {
        params.set("mode", "editor")
      }
      if (url) {
        params.set("documentUrl", url)
      } else {
        params.delete("documentUrl")
      }
      router.replace("/workspace?" + params.toString())
    },
    [searchParams],
  )

  return navigate
}
