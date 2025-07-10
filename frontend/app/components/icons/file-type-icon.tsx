import {
  IconFile,
  IconFileText,
  IconFileTypeCsv,
  IconFileTypeDocx,
  IconFileTypePdf,
  IconFileTypePpt,
  IconFileTypeTxt,
  IconFileTypeXls,
  type IconProps,
} from "@tabler/icons-react"

export default function FileTypeIcon({ name, ...props }: { name: string } & IconProps) {
  if (name.endsWith(".txt")) {
    return <IconFileTypeTxt {...props} />
  }
  if (name.endsWith(".pdf")) {
    return <IconFileTypePdf {...props} />
  }
  if (name.endsWith(".doc") || name.endsWith(".docx")) {
    return <IconFileTypeDocx {...props} />
  }
  if (name.endsWith(".md")) {
    return <IconFileText {...props} />
  }
  if (name.endsWith(".ppt") || name.endsWith(".pptx")) {
    return <IconFileTypePpt {...props} />
  }
  if (name.endsWith(".xls") || name.endsWith(".xlsx")) {
    return <IconFileTypeXls {...props} />
  }
  if (name.endsWith(".csv")) {
    return <IconFileTypeCsv {...props} />
  }

  return <IconFile {...props} />
}
