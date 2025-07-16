import { deleteDocumentById, TyceFile, uploadToKnowledgeBase } from "@/services/allServices"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import apiClient from "@/lib/ky"

type Props = {
  callback: (documentId: string) => void
}

export default function useDocxFile(props: Props) {
  const queryClient = useQueryClient()

  const { mutate, isPending, variables } = useMutation({
    mutationFn: async ({ documentId, filePath }: { documentId: string; filePath: string }) => {
      const response = await apiClient
        .post("document/convert-v2", {
          json: { document_id: documentId, filePath: filePath },
        })
        .json<{ document: Record<string, unknown> }>()
      const content = JSON.stringify(response.document)
      const fileName = filePath.split("/").at(-1)!.replace(".docx", `.${TyceFile.Document}`)
      const fileLocation = filePath.split("/").slice(0, -1).join("/")
      const file = new File([content], fileName, { type: "application/json" })
      const { document_id: newDocumentId } = await uploadToKnowledgeBase(file, fileLocation)
      // Delete the original .docx file after successful conversion
      await deleteDocumentById(documentId)
      await queryClient.invalidateQueries({ queryKey: ["files", filePath.split("/").slice(0, -1)] })
      props.callback(newDocumentId)
    },
  })

  return {
    openDocxFile: mutate,
    isOpening: isPending,
    docxDocumentId: variables?.documentId,
    docxPath: variables?.filePath,
  }
}
