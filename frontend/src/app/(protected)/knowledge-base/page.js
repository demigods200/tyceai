import FileManager from "@/components/shared/FileManager"

export default function KnowledgeBase() {
  return (
    <main className="h-screen bg-neutral-100">
      <div className="flex flex-col gap-8 mx-auto container justify-center h-screen">
        <h1 className="text-3xl font-bold">Knowledge base</h1>
        <FileManager />
      </div>
    </main>
  )
}
