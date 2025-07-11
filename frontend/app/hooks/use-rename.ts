import { useEffect } from "react"
import { useTabStore, type Tab } from "@/stores/tab-store"
import { useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router"

import apiClient from "@/lib/ky"

export default function useRename() {
  const queryClient = useQueryClient()

  const replaceTab = useTabStore((store) => store.replaceTab)
  const [searchParams, setSearchParams] = useSearchParams()
  let documentUrl = searchParams.get("documentUrl") ?? ""

  // This is same logic as useDocument hook without tc file support
  async function renameDocument(e: CustomEvent<{ tab: Tab; name: string }>) {
    if (!documentUrl) {
      throw Error("Cannot rename non-existent file")
    }
    const pathParts = documentUrl.split("/")
    pathParts.splice(-1, 1, e.detail.name)
    const newDocumentKey = pathParts.join("/")

    if (newDocumentKey === documentUrl) {
      return
    }

    // instantly update tab name
    replaceTab(newDocumentKey)

    try {
      await apiClient.post("knowledge-base-document/rename", {
        json: {
          old_key: documentUrl,
          new_key: newDocumentKey,
        },
      })
    } catch (error) {
      // revert if rename fails
      replaceTab(documentUrl)
      console.error("Error renaming document: ", error)
      return
    }

    const params = new URLSearchParams(location.search)
    params.set("documentUrl", newDocumentKey)
    setSearchParams(params, { replace: true })
    queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
  }

  useEffect(() => {
    document.addEventListener("onrenameend", renameDocument as unknown as EventListener)
    return () => {
      document.removeEventListener("onrenameend", renameDocument as unknown as EventListener)
    }
  }, [])
}
