import { IconExternalLink } from "@tabler/icons-react";
import type { ToolMessageProps } from "."

export default function DuckDuckGoTool({ content }: ToolMessageProps) {
  const results: { snippet: string; title: string; link: string }[] = JSON.parse(content)

  return (
    <div className="px-4">
      {results.map((result) => (
        <a key={result.link} href={result.link} className="block my-2">
          <b className="flex items-center gap-2">{result.title} <IconExternalLink size={18} /></b>
          <p>{result.snippet}</p>
        </a>
      ))}
    </div>
  )
}
