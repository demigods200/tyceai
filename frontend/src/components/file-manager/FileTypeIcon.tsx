import { IconFile, IconFileText, IconFileTypeDocx, IconFileTypePdf, IconFileTypeTxt, IconFileTypePpt, IconFileTypeXls, IconFileTypeCsv } from "@tabler/icons-react"

export default function FileTypeIcon({ name }: { name: string }) {
  if (name.endsWith(".txt")) {
    return <IconFileTypeTxt />
  }
  if (name.endsWith(".pdf")) {
    return <IconFileTypePdf />
  }
  if (name.endsWith(".doc") || name.endsWith(".docx")) {
    return <IconFileTypeDocx />
  }
  if (name.endsWith(".md")) {
    return <IconFileText />
  }
  if (name.endsWith(".ppt") || name.endsWith(".pptx")) {
    return <IconFileTypePpt />
  }
  if (name.endsWith(".xls") || name.endsWith(".xlsx")) {
    return <IconFileTypeXls />
  }
  if (name.endsWith(".csv")) {
    return <IconFileTypeCsv />
  }

  return <IconFile />
}
