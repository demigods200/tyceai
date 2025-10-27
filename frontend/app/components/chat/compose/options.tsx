import { useState } from "react"
import useAttachments from "@/hooks/use-attachment"
import { S3Folder, S3FolderExtensions } from "@/services/allServices"
import { useAttachmentStore } from "@/stores/attachment-store"
import { IconBook, IconUpload } from "@tabler/icons-react"

import KnowledgeBaseSelector from "@/components/file-manager/knowledge-base-selector"
import { Button } from "@/components/ui/button"
import apiClient from "@/lib/ky"

type Props = {
  onSelect: (path: string) => void
}

export type SuggestionItem = {
  label: string
  component: (props: Props) => React.ReactNode
}

export const suggestionItems: SuggestionItem[] = [
  { label: "Documents", component: DocumentItem },
  { label: "Upload", component: UploadItem },
  { label: "Tabs", component: TabItem },
]

function UploadItem({ onSelect }: Props) {
  const { addAttachments } = useAttachments()

  return (
    <Button
      variant="ghost"
      className="p-1.5 rounded-md h-8 justify-start relative focus-within:outline-hidden focus-within:ring-2 focus-within:ring-neutral-300 focus-within:ring-offset-2 "
      tabIndex={-1}>
      <IconUpload />
      <input
        type="file"
        title=""
        className="absolute inset-0 opacity-0 cursor-pointer file:cursor-pointer"
        accept={S3FolderExtensions[S3Folder.DOCUMENTS]?.map((ext) => `.${ext}`).join(",")}
        onChange={async (e) => {
          if (!e.target.files) {
            return
          }
          await addAttachments(Array.from(e.target.files))
          const fileName = e.target.files.item(0)?.name
          if (!fileName) {
            return
          }
          onSelect(fileName)
        }}
      />
      From My Computer
    </Button>
  )
}

function TabItem({ onSelect: _ }: Props) {
  return (
    <Button variant="ghost" className="p-1.5 rounded-md h-8 justify-start">
      Opened Tabs
    </Button>
  )
}

function DocumentItem({ onSelect }: Props) {
  const [open, setOpen] = useState(false)
  const { initAttachments } = useAttachmentStore((state) => state)
  const { addAttachments } = useAttachments()

  return (
    <>
      <Button variant="ghost" className="p-1.5 rounded-md h-8 justify-start" onClick={() => setOpen(true)}>
        <IconBook />
        Documents
      </Button>

      <KnowledgeBaseSelector
        open={open}
        onOpenChange={setOpen}
        selectionMode="files"
        onPick={async (selectedFiles) => {
          const file = selectedFiles?.at(0)?.path
          if (!file) {
            return
          }
          const fileName = file.split("/").at(-1)!
          initAttachments([fileName])
          const content = await apiClient
            .post("knowledge-base-document/download", {
              json: { keys: [file] },
            })
            .blob()
          const downloadedFile = new File([content], fileName, { type: content.type })
          await addAttachments([downloadedFile])
          onSelect(fileName)
        }}
      />
    </>
  )
}
