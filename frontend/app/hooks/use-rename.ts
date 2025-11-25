import { useEffect } from "react"
import { useWorkspaceStore, type Tab } from "@/stores/workspace-store"
import { useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router"

import apiClient from "@/lib/ky"

export default function useRename() {
  const queryClient = useQueryClient()

  const setDocumentMeta = useWorkspaceStore((store) => store.setDocumentMeta)
  const [searchParams] = useSearchParams()
  let documentId = searchParams.get("documentId") ?? ""

  async function renameDocument(e: CustomEvent<{ tab: Tab; name: string }>) {
    const metadata = structuredClone(e.detail.tab.metadata)
    if (!metadata) {
      throw Error("Cannot rename non-existent document")
    }

    const currentPath = metadata?.virtualPath
    if (!currentPath) {
      throw Error("Cannot rename document without a path")
    }

    const pathParts = currentPath.split("/")
    pathParts.splice(-1, 1, e.detail.name)
    const newDocumentPath = pathParts.join("/")

    if (newDocumentPath === currentPath) {
      return
    }

    // Instantly update tab path
    metadata.virtualPath = newDocumentPath
    setDocumentMeta(documentId, metadata)

    try {
      await apiClient.post("kb-document/rename", {
        json: {
          document_id: documentId,
          new_virtual_path: newDocumentPath,
        },
      })
    } catch (error) {
      // Revert if rename fails
      metadata.virtualPath = currentPath
      setDocumentMeta(documentId, metadata)
      console.error("Error renaming document: ", error)
      return
    }

    queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
  }

  useEffect(() => {
    document.addEventListener("onrenameend", renameDocument as unknown as EventListener)
    return () => {
      document.removeEventListener("onrenameend", renameDocument as unknown as EventListener)
    }
  }, [documentId])
}
