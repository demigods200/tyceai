"use client"

import { useSelectedLayoutSegment } from "next/navigation"

import Navbar from "@/components/layout/Navbar"
import Sidebar from "@/components/layout/Sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function ProtectedLayout({ children }) {
  const segment = useSelectedLayoutSegment()

  const getTitle = () => {
    switch (segment) {
      case "home":
        return "New Project"
      case "knowledge-base":
        return "Knowledge Base"
      case "templates":
        return "Templates"
      default:
        return "CIBC Digital Pods"
    }
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen w-screen bg-main">
        <Sidebar />
        <div className="flex flex-col flex-1 ml-16">
          <Navbar title={getTitle()} />
          <main className="flex-1 overflow-auto">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  )
}
