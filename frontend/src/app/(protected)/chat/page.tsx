import ComposeMessage from "@/components/new/compose-message"
import { cn } from "@/lib/utils"
import ChatMessages from "./chat-messages"
import DisplaySwitch from "./display-switch"

export default async function Chat({
  searchParams,
}: {
  searchParams: Promise<{ mode: "editor" | "chat" | "both"; chatId: string }>
}) {
  const { mode, chatId } = await searchParams

  return (
    <div className="flex flex-col">
      <header className="border-b border-b-gray-200">
        <DisplaySwitch className="ml-auto p-5" mode={mode} />
      </header>
      <section className="flex flex-1">
        <div className={cn("border flex-1", mode === "chat" && "hidden")}>dummy editor</div>
        <div
          className={cn(
            "container max-w-4xl mx-auto p-4 pt-0 flex flex-col h-[calc(100dvh_-_65px)]",
            mode === "both" ? "max-w-md" : "flex-1",
            mode === "editor" && "hidden",
          )}>
          <ChatMessages chatId={chatId} />
          <ComposeMessage />
        </div>
      </section>
    </div>
  )
}
