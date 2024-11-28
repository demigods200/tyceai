import Sidebar from "@/components/layout/Sidebar"
import KnowledgeBaseUploader from "@/components/knowledge-base/KnowledgeBaseUploader"

export default function KnowledgeBase() {
  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 p-8 ml-16 overflow-hidden">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold mb-6">Knowledge Base</h1>
          <KnowledgeBaseUploader />
        </div>
      </main>
    </div>
  )
} 