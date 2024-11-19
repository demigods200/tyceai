"use client"

import React from "react"
import { useRouter } from "next/navigation"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Image from "next/image"
import { useToast } from "@/hooks/use-toast"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { ChevronDown } from "lucide-react"

export default function Sidebar() {
  const router = useRouter()
  const supabase = createClientComponentClient()
  const { toast } = useToast()

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()

      if (error) {
        console.error("Error signing out:", error.message)
        toast({
          variant: "destructive",
          title: "Sign out failed",
          description: error.message,
        })
        return
      }

      // Check if user is actually signed out
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session) {
        console.log("Successfully signed out")
        router.replace("/signin")
      } else {
        console.error("Sign out appeared successful but session still exists")
        // You might want to show a toast/notification here
      }
    } catch (error) {
      console.error("Unexpected error during sign out:", error)
      toast({
        variant: "destructive",
        title: "Sign out failed",
        description: "An unexpected error occurred. Please try again.",
      })
    }
  }
  const [isExpanded, setIsExpanded] = React.useState(false)

  const projectItems = [
    { name: "Scotiabank Web Application", url: "/projects/scotiabank" },
    { name: "SaskPower RFP for Energy Efficiency", url: "/projects/saskpower" },
    { name: "Citibank Data Assessment", url: "/projects/citibank" },
  ]

  const settingItems = [
    { name: "Content Library", url: "/settings/content" },
    { name: "Template Management", url: "/settings/templates" },
    { name: "Access Controls", url: "/settings/access" },
    { name: "Integrations", url: "/settings/integrations" },
  ]

  return (
    <SidebarComponent
      collapsible="none"
      className={`fixed top-0 left-0 h-full transition-all duration-200 z-50 border-r shadow-lg ${isExpanded ? "w-64" : "w-16"}`}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}>
      <SidebarHeader>
        <div className="flex items-center h-14 ml-4">
          <Button
            variant="ghost"
            size="md"
            className="p-0 hover:bg-transparent"
            onClick={() => router.push("/home")}
            aria-label="Go to home page">
            <Image src="/tyce-logo.svg" alt="Tyce Logo" width={26} height={26} className="cursor-pointer" />
          </Button>
        </div>
      </SidebarHeader>
      <SidebarContent className="pt-0 ml-2">
        <SidebarMenu>
          <SidebarMenuItem className="mb-2">
            <SidebarMenuButton tooltip="Create Project" className="w-full flex justify-start items-center gap-4 ml-2">
              <Image src="/plus.svg" alt="Create Project" width={26} height={26} />
              <div className="flex items-center gap-2">
                {isExpanded ? <span className="text-md font-semibold">Create Project</span> : null}
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <Collapsible defaultOpen className="group/collapsible mb-2">
            <SidebarMenuItem>
              <CollapsibleTrigger asChild>
                <SidebarMenuButton tooltip="Projects" className="w-full flex justify-start items-center gap-4 ml-2">
                  <Image src="/document.svg" alt="Projects" width={22} height={22} />
                  <div className="flex items-center justify-between w-full">
                    {isExpanded ? <span className="text-md font-semibold">Projects</span> : null}
                    {isExpanded && <ChevronDown className="h-4 w-4 mr-2 transition-transform group-data-[state=open]/collapsible:rotate-180" />}
                  </div>
                </SidebarMenuButton>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarMenuSub>
                  {projectItems.map((item) => (
                    <SidebarMenuSubItem key={item.name}>
                      <SidebarMenuSubButton
                        asChild
                        className={`pl-6 ${isExpanded ? "" : "hidden"}`}
                      >
                        <a href={item.url} className="block truncate text-sm">{item.name}</a>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              </CollapsibleContent>
            </SidebarMenuItem>
          </Collapsible>

          <SidebarMenuItem className="mb-2">
            <SidebarMenuButton tooltip="Sales Dashboard" className="w-full flex justify-start items-center gap-4 ml-2">
              <Image src="/chart-bar.svg" alt="Dashboard" width={22} height={22} />
              <div>{isExpanded ? <span className="text-md font-semibold">Sales Dashboard</span> : null}</div>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <Collapsible className="group/collapsible">
            <SidebarMenuItem>
              <CollapsibleTrigger asChild>
                <SidebarMenuButton tooltip="Settings" className="w-full flex justify-start items-center gap-4 ml-2">
                  <Image src="/settings.svg" alt="Settings" width={22} height={22} />
                  <div className="flex items-center justify-between w-full">
                    {isExpanded ? <span className="text-md font-semibold">Settings</span> : null}
                    {isExpanded && <ChevronDown className="h-4 w-4 mr-2 transition-transform group-data-[state=open]/collapsible:rotate-180" />}
                  </div>
                </SidebarMenuButton>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarMenuSub>
                  {settingItems.map((item) => (
                    <SidebarMenuSubItem key={item.name}>
                      <SidebarMenuSubButton
                        asChild
                        className={`pl-6 ${isExpanded ? "" : "hidden"}`}
                      >
                        <a href={item.url} className="block truncate text-sm">{item.name}</a>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              </CollapsibleContent>
            </SidebarMenuItem>
          </Collapsible>
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="mb-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <Button
              variant="ghost"
              size="sm"
              className={`${
                isExpanded ? "w-full justify-start p-2" : "w-auto p-2 justify-center"
              } h-auto min-h-[40px]`}>
              <div className={`flex items-center ${isExpanded ? "gap-3" : ""}`}>
                <Avatar className="h-8 w-8">
                  <AvatarImage src="/profile-photo.jpeg" alt="User" />
                  <AvatarFallback>AC</AvatarFallback>
                </Avatar>
                <span className={`${isExpanded ? "text-md font-semibold" : "hidden"}`}>Account</span>
              </div>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className={`${isExpanded ? "w-full justify-start p-2 ml-2 mt-2" : "w-auto p-2 ml-2 mt-2 justify-center h-auto"}`}>
              <LogOut className="h-8 w-8" />
              <span className={isExpanded ? "text-md font-semibold" : "hidden"}>Logout</span>
            </Button>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </SidebarComponent>
  )
}
