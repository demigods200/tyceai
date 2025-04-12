import { Suspense } from "react"

import Sidebar from "@/components/new/sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function Layout({ children }) {
  return (
    <SidebarProvider defaultOpen={false}>
      <div className="flex h-screen w-screen relative">
        <Suspense>
          <Sidebar />
        </Suspense>
        <main className="ml-[var(--sidebar-width-icon)] w-[calc(100%_-_var(--sidebar-width-icon))] h-full">
          {children}
        </main>
      </div>
    </SidebarProvider>
  )
}
