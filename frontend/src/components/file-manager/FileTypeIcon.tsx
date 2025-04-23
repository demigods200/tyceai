import { IconFile, IconFileText, IconFileTypeDocx, IconFileTypePdf, IconFileTypeTxt } from "@tabler/icons-react"

export default function FileTypeIcon({ name }: { name: string }) {
  if (name.endsWith(".txt")) {
    return <IconFileTypeTxt />
  }
  if (name.endsWith(".pdf")) {
    return <IconFileTypePdf />
  }
  if (name.endsWith(".docx")) {
    return <IconFileTypeDocx />
  }
  if (name.endsWith(".md")) {
    return <IconFileText />
  }

  return <IconFile />
}
