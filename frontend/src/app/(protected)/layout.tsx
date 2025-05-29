import Sidebar from "@/components/new/sidebar"
import TyceIcon from "@/components/shared/tyce-icon"
import { Button } from "@/components/ui/button"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function Layout({ children }) {
  return (
    <>
      <div className="fixed bg-white inset-0 z-[9999] pointer-events-none lg:hidden flex flex-col items-center justify-center gap-4">
        <div className="flex flex-col items-center">
          <h4 className="font-semibold text-xl">Tyce works on desktop only</h4>
          <p className="font-normal text-base">Please try again on a computer</p>
        </div>
        <p className="font-normal text-base mt-4">
          Mobile app coming soon...
        </p>

        <Button size="icon" className="size-10 mb-6 bg-primary [&_svg]:scale-140 pointer-events-none">
          <TyceIcon fill="white" />
        </Button>
        <a href="https://tyce.ai" className="font-normal text-base text-primary underline pointer-events-auto">Visit tyce.ai</a>
        <TyceIcon fill="#F6F7F8" className="fixed size-80 bottom-0 -left-6" />
        <TyceIcon fill="#F6F7F8" className="fixed size-80 -top-16 -right-16" />
      </div>
      <SidebarProvider defaultOpen={false}>
        <div className="flex h-screen w-screen relative pointer-events-none overflow-hidden lg:pointer-events-auto lg:overflow-auto">
          <Sidebar />
          <main className="ml-[var(--sidebar-width-icon)] w-[calc(100%_-_var(--sidebar-width-icon))] h-full">
            {children}
          </main>
        </div>
      </SidebarProvider>
    </>
  )
}
