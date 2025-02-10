"use client"

import { useSelectedLayoutSegment } from "next/navigation"

import Navbar from "@/components/layout/Navbar"
import Sidebar from "@/components/layout/Sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function ProtectedLayout({ children }) {
  const segment = useSelectedLayoutSegment()

  return (
    <SidebarProvider
      defaultOpen={false}
      style={{
        "--sidebar-width-icon": "4rem",
        "--sidebar-width": "12rem",
      }}>
      <div className="flex h-screen w-screen bg-main relative">
        <Sidebar />
        <div className="flex flex-col flex-1 ml-16 w-[calc(100%_-_var(--sidebar-width-icon))]">
          {segment === "chat" && <Navbar segment={segment} />}
          <main className="flex-1 overflow-auto bg-gray-100">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  )
}
