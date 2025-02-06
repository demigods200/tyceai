import { ArrowRight } from "lucide-react"
import { Card } from "@/components/ui/card"

export function ActionCard({ title, description, onClick, disabled = false }) {
  return (
    <Card
      onClick={disabled ? undefined : onClick}
      className={`
        relative p-6 rounded-2xl
        shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)]
        border-2 border-white backdrop-blur
        transition-all duration-200
        flex flex-col
        ${disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:scale-[1.02]'}
      `}
    >
      <p className="text-[#212237] text-2xl font-bold leading-relaxed">
        <span className="bg-gradient-to-r from-blue-700 to-blue-400 bg-clip-text text-transparent">
          {title}
        </span> {description}
      </p>
      <div className="self-end w-8 h-8 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] border-2 border-blue-600 flex items-center justify-center">
        <ArrowRight className="w-5 h-5 text-[#0061fd] group-hover:translate-x-1 transition-transform" />
      </div>
    </Card>
  )
}
