import FileManager from "@/components/file-manager/file-manager"
import type { Route } from "./+types/files"

export default function Files(_props: Route.ComponentProps) {
  return (
    <div className="container mx-auto">
      <FileManager />
    </div>
  )
}
