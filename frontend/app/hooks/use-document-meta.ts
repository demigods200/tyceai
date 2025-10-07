import { useEffect } from "react"
import { getDocument } from "@/services/allServices"
import { useTabStore } from "@/stores/workspace-store"
import { useQuery, useQueryClient } from "@tanstack/react-query"

export default function useDocumentMeta() {
  const currentTab = useTabStore((store) => store.currentTab)
  const { setDocumentMeta } = useTabStore()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!currentTab?.documentId) {
      setDocumentMeta(currentTab?.documentId, undefined)
    }
    return () => {
      queryClient.cancelQueries({ queryKey: ["metadata", currentTab?.id, currentTab?.documentId] })
    }
  }, [currentTab?.documentId])

  return useQuery({
    queryKey: ["metadata", currentTab?.id, currentTab?.documentId] as const,
    queryFn: async ({ signal, queryKey }) => {
      const documentId = queryKey[2]!
      const doc = await getDocument(documentId, { signal })
      if (!signal.aborted) {
        setDocumentMeta(documentId, doc)
      }
      return doc
    },
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    staleTime: 240_000, // after 5 mins s3 url will expire, so we set to 4 mins to refetch before it expires
    enabled: Boolean(currentTab?.documentId),
  })
}
