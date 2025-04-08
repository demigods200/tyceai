import { BookOpenCheckIcon } from "lucide-react"

import ChatMarkdown from "../ChatMarkdown"

export default function KnowledgeBaseTool({ name, args, content }) {
  return (
    <div className="flex items-start gap-4 w-full p-4 bg-white rounded-t-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white border-b-0 backdrop-blur-sm">
      <div className="capitalize">
        <BookOpenCheckIcon />
      </div>
      <div className="flex flex-col">
        <div>
          <div className="flex gap-2">
            <span className="capitalize font-bold">Query:</span>
            <span>{args?.query}</span>
          </div>
          <div className="flex gap-2">
            <span className="capitalize font-bold">No. of Documents:</span>
            <span>{args?.n_documents}</span>
          </div>
        </div>
        <div className="mt-2">
          <ChatMarkdown>{content}</ChatMarkdown>
        </div>
      </div>
    </div>
  )
}
