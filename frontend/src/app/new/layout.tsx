import Sidebar from "@/components/new/sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider defaultOpen={false}>
      <div className="flex h-screen w-screen bg-main relative">
        <Sidebar />
        <main className="ml-[var(--sidebar-width-icon)] w-[calc(100%_-_var(--sidebar-width-icon))] bg-gray-100">
          {children}
        </main>
      </div>
    </SidebarProvider>
  )
}
