import Image from "next/image"

import ChatMarkdown from "./ChatMarkdown"
import ToolMessage from "./tools"

export default function Message({ role, ...props }) {
  if (role === "user") {
    return <UserMessage {...props} />
  }
  if (role === "assistant") {
    if (props.toolName) {
      return <ToolResponseMessage {...props} />
    }
    if (!props.content) {
      return null
    }
    return <AssistantMessage {...props} />
  }
  if (role === "tool") {
    return <ToolMessage {...props} />
  }
  throw new Error(`Unsupported message role: ${role}`)
}

function AssistantMessage({ content }) {
  return (
    <div className="flex items-start gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
      <Image
        src="/tyce-logo.svg"
        alt="Assistant avatar"
        width={28}
        height={28}
        className="rounded-full flex-shrink-0"
      />
      <div>
        <ChatMarkdown>{content}</ChatMarkdown>
      </div>
    </div>
  )
}

function UserMessage({ content }) {
  return (
    <div className="flex items-start gap-4 w-full p-4 bg-white rounded-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur">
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

function ToolResponseMessage(props) {
  return (
    <div className="flex items-start gap-4 !mt-0 w-full p-4 pl-14 bg-white rounded-b-2xl shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white border-t-0 backdrop-blur">
      <div>
        <ChatMarkdown>{props.content}</ChatMarkdown>
      </div>
    </div>
  )
}
