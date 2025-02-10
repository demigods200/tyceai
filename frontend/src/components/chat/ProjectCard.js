import { ArrowRight } from "lucide-react"

import { Card, CardContent, CardHeader } from "@/components/ui/card"

export default function ProjectCard({ projectName, title, clientName, onClick }) {
  return (
    <Card
      onClick={onClick}
      className="shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)] border-2 border-white backdrop-blur min-w-[280px] max-w-[400px] w-full cursor-pointer">
      <CardHeader className="pb-0">
        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 leading-tight inline-block border-b border-gray-200 pb-2">
          {projectName}
        </h3>
      </CardHeader>
      <CardContent className="space-y-2 pt-2">
        <div className="flex justify-between items-center border-b border-gray-200 pb-2">
          <span className="text-sm">{clientName}</span>
        </div>
        <div className="flex justify-between items-center">
          <p className="text-sm text-zinc-600 line-clamp-2 flex-1">{title}</p>
          <div className="w-8 h-8 bg-white rounded-full shadow-[4px_4px_15px_0px_rgba(0,0,0,0.10)] border-2 border-blue-600 flex items-center justify-center ml-4">
            <ArrowRight className="w-5 h-5 text-blue-600" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
