import Image from "next/image"
import { BookOpenCheckIcon } from "lucide-react"
import ReactMarkdown from "react-markdown"

export default function Message({ role, ...props }) {
  if (role === "user") {
    return <UserMessage {...props} />
  }
  if (role === "assistant") {
    return <AssistantMessage {...props} />
  }
  if (role === "tool") {
    return <ToolMessage {...props} />
  }
  throw new Error(`Unsupported message role: ${role}`)
}

function ToolMessage({ name, args, content }) {
  return (
    <div className="flex items-center gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <div className="capitalize">
        <BookOpenCheckIcon />
      </div>
      <div className="flex flex-col">
        <div>
          {Object.entries(args).map(([key, val]) => (
            <div key={key} className="flex gap-2">
              <span className="capitalize font-bold">{key}:</span>
              <span>{val}</span>
            </div>
          ))}
        </div>
        <div className="mt-2">
          <ReactMarkdown>{content}</ReactMarkdown>
        </div>
      </div>
    </div>
  )
}

function AssistantMessage({ content }) {
  return (
    <div className="flex items-center gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/tyce-logo.svg"
        alt="Assistant avatar"
        width={28}
        height={28}
        className="rounded-full flex-shrink-0"
      />
      <div>{content}</div>
    </div>
  )
}

function UserMessage({ content }) {
  return (
    <div className="flex items-center gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/profile-photo.jpeg"
        alt="User avatar"
        width={32}
        height={32}
        className="rounded-full flex-shrink-0"
      />
      <div>{content}</div>
    </div>
  )
}
