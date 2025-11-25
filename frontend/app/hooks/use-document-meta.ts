import { useEffect } from "react"
import { getDocument } from "@/services/allServices"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { useQuery, useQueryClient } from "@tanstack/react-query"

export default function useDocumentMeta() {
  const currentTab = useWorkspaceStore((store) => store.currentTab)
  const { setDocumentMeta } = useWorkspaceStore()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!currentTab?.documentId) {
      setDocumentMeta(currentTab?.documentId, undefined)
    }
    return () => {
      queryClient.cancelQueries({ queryKey: ["metadata", currentTab?.id, currentTab?.documentId] })
    }
  }, [currentTab?.documentId])

  const query = useQuery({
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
    refetchOnMount: true,
    staleTime: 290_000, // after 5 mins s3 url will expire, so we set to few seconds before it expires
    enabled: Boolean(currentTab?.documentId),
  })

  // Ensure document loading gets fresh metadata by returning loading state
  // also when we are refetching and still having stale data
  return {
    ...query,
    isLoading: query.isLoading || (query.isRefetching && query.isStale),
  }
}
