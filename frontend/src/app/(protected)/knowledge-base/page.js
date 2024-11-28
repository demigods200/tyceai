import Sidebar from "@/components/layout/Sidebar"
import KnowledgeBaseManager from "@/components/knowledge-base/KnowledgeBaseManager"

export default function KnowledgeBase() {
  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 p-8 ml-16 overflow-hidden">
        <div className="max-w-4xl mx-auto">
          <KnowledgeBaseManager />
        </div>
      </main>
    </div>
  )
}
