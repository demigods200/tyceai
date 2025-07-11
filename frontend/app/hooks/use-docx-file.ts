import { deleteFileFromKnowledgeBase, TyceFile, uploadToKnowledgeBase } from "@/services/allServices"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import apiClient from "@/lib/ky"

type Props = {
  callback: (filePath: string) => void
}

export default function useDocxFile(props: Props) {
  const queryClient = useQueryClient()
  const { mutate, isPending, variables } = useMutation({
    mutationFn: async (filePath: string) => {
      if (!filePath.endsWith(".docx")) {
        throw Error("Only .docx files supported")
      }
      const response = await apiClient
        .post("document/convert", {
          json: { path: filePath },
        })
        .json<{ document: Record<string, unknown> }>()
      const content = JSON.stringify(response.document)
      const fileName = filePath.split("/").at(-1)!.replace(".docx", `.${TyceFile.Document}`)
      const fileLocation = filePath.split("/").slice(0, -1).join("/")
      const file = new File([content], fileName, { type: "application/json" })
      const { file_path } = await uploadToKnowledgeBase(file, fileLocation)
      await deleteFileFromKnowledgeBase(filePath, false)
      await queryClient.invalidateQueries({ queryKey: ["files", filePath.split("/").slice(0, -1)] })
      props.callback(file_path)
    },
  })

  return { openDocxFile: mutate, isOpening: isPending, docxPath: variables }
}
