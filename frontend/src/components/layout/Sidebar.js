"use client"

import React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useToast } from "@/hooks/use-toast"
import { USER_ROLES, useUserRole } from "@/hooks/use-user-role"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import clsx from "clsx"
import { ChartNoAxesColumnIncreasing, ChevronDown, File, Files, Folder, LogOut, Plus } from "lucide-react"

import { CheckFeatureFlag } from "@/components/demo/CheckFeatureFlag"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar"

export default function Sidebar() {
  const router = useRouter()
  const supabase = createClientComponentClient()
  const { toast } = useToast()
  const role = useUserRole()
  const { setOpen } = useSidebar()
  const pathname = usePathname()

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

  const projectItems = [
    { name: "Scotiabank Web Application", url: "/projects/scotiabank" },
    { name: "SaskPower RFP for Energy Efficiency", url: "/projects/saskpower" },
    { name: "Citibank Data Assessment", url: "/projects/citibank" },
  ]

  return (
    <SidebarComponent collapsible="icon" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="h-12 group-data-[collapsible=icon]:!size-12 [&>svg]:size-5">
              <Link href="/home">
                <Image src="/tyce-logo.svg" alt="Tyce Logo" width={30} height={30} className="cursor-pointer" />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <div className="flex items-center justify-center">
        <div className="w-[70%] h-px bg-gray-200" />
      </div>

      <SidebarContent>
        <SidebarMenu>
          <SidebarGroup className="space-y-2 ml-1">
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className={clsx(
                  "h-10 my-1 group-data-[collapsible=icon]:!size-10",
                  pathname === "/home" && "font-bold",
                )}>
                <Link href="/home">
                  <Image src="/plus.svg" alt="Create Project" width={28} height={28} className="mr-2 size-6" />
                  <span>Create Project</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <CheckFeatureFlag eligibleRoles={[USER_ROLES.DEMO_USER]}>
              <Collapsible className="group/collapsible" defaultOpen={false}>
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton className="h-10 my-1 group-data-[collapsible=icon]:!size-10">
                      <Image src="/projects.svg" alt="Projects" width={24} height={24} className="mr-2" />
                      Projects
                      <ChevronDown className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {projectItems.map((item) => (
                        <SidebarMenuSubItem key={item.name}>
                          <SidebarMenuSubButton asChild>
                            <Link href={item.url}>
                              <span className="truncate text-ellipsis">{item.name}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            </CheckFeatureFlag>

            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className={clsx(
                  "h-10 my-1 group-data-[collapsible=icon]:!size-10",
                  pathname === "/knowledge-base" && "font-bold",
                )}>
                <Link href="/knowledge-base">
                  <Image
                    src="/knowledge-base.svg"
                    alt="Knowledge Base"
                    width={24}
                    height={24}
                    className="mr-2 size-6"
                  />
                  <span>Knowledge Base</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className={clsx(
                  "h-10 my-1 group-data-[collapsible=icon]:!size-10",
                  pathname === "/templates" && "font-bold",
                )}>
                <Link href="/templates">
                  <Image src="/templates.svg" alt="Templates" width={24} height={24} className="mr-2" />
                  <span>Templates</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarGroup>
        </SidebarMenu>
      </SidebarContent>

      <div className="flex items-center justify-center">
        <div className="w-[70%] h-px bg-gray-200" />
      </div>

      <SidebarFooter>
        <SidebarMenu>
          <CheckFeatureFlag eligibleRoles={[USER_ROLES.DEMO_USER]}>
            <SidebarMenuButton className="h-10 my-1 group-data-[collapsible=icon]:!size-10">
              <Avatar className="size-8">
                <AvatarImage src="/profile-photo.jpeg" alt="User" />
                <AvatarFallback>AC</AvatarFallback>
              </Avatar>
              <span>Account</span>
            </SidebarMenuButton>
          </CheckFeatureFlag>

          <SidebarMenuItem>
            <SidebarMenuButton className="h-10 group-data-[collapsible=icon]:!size-10" onClick={handleSignOut}>
              <LogOut className="ml-2" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </SidebarComponent>
  )
}
