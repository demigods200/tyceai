import Sidebar from "@/components/layout/Sidebar"
import Navbar from "@/components/layout/Navbar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function ProtectedLayout({ children }) {
  return (
    <SidebarProvider>
      <div className="flex h-screen w-screen">
        <Sidebar />
        <div className="flex flex-col flex-1 ml-16">
          <Navbar title="Meridian Web Application" />{" "}
          {/* TODO: We'll need to handle dynamic titles */}
          <main className="flex-1 overflow-auto">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  )
}
