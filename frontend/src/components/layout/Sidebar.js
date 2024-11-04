"use client"

import React from "react"
import { useRouter } from "next/navigation"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { Plus, BarChart3, Settings, FileText, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Image from "next/image"
import { useToast } from "@/hooks/use-toast"


export default function Sidebar() {
  const router = useRouter()
  const supabase = createClientComponentClient()
  const { toast } = useToast()

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      
      if (error) {
        console.error('Error signing out:', error.message)
        toast({
          variant: "destructive",
          title: "Sign out failed",
          description: error.message
        })
        return
      }

      // Check if user is actually signed out
      const { data: { session } } = await supabase.auth.getSession()
      
      if (!session) {
        console.log('Successfully signed out')
        router.replace('/signin')
      } else {
        console.error('Sign out appeared successful but session still exists')
        // You might want to show a toast/notification here
      }
    } catch (error) {
      console.error('Unexpected error during sign out:', error)
      toast({
        variant: "destructive",
        title: "Sign out failed",
        description: "An unexpected error occurred. Please try again."
      })
    }
  }
  const [isExpanded, setIsExpanded] = React.useState(false)

  console.log("HERE")
  return (
    <SidebarComponent
      collapsible="none"
      className={`fixed top-0 left-0 h-full transition-all duration-200 z-50 ${
        isExpanded ? "w-64" : "w-16"
      }`}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}>
      <SidebarHeader>
        <div className="flex items-center h-14 px-2">
          <Button
            variant="ghost"
            size="sm"
            className="p-0 hover:bg-transparent"
            onClick={() => router.push("/home")}
            aria-label="Go to home page"
          >
            <Image 
              src="/tyce-logo.svg" 
              alt="Tyce Logo" 
              width={24} 
              height={24} 
              className="cursor-pointer"
            />
          </Button>
        </div>
      </SidebarHeader>
      <SidebarContent className="pt-0 ml-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Create Project"
              className={isExpanded ? "" : "justify-center px-2"}>
              <Plus className="h-4 w-4" />
              <span className={isExpanded ? "" : "hidden"}>Create Project</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Projects"
              className={isExpanded ? "" : "justify-center px-2"}>
              <FileText className="h-4 w-4" />
              <span className={isExpanded ? "" : "hidden"}>Projects</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Sales Dashboard"
              className={isExpanded ? "" : "justify-center px-2"}>
              <BarChart3 className="h-4 w-4" />
              <span className={isExpanded ? "" : "hidden"}>Sales Dashboard</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Admin Settings"
              className={isExpanded ? "" : "justify-center px-2"}>
              <Settings className="h-4 w-4" />
              <span className={isExpanded ? "" : "hidden"}>Admin Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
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
              <div className={`flex items-center ${isExpanded ? "gap-2" : ""}`}>
                <Avatar className="h-6 w-6">
                  <AvatarImage src="/profile-photo.jpeg" alt="User" />
                  <AvatarFallback>AC</AvatarFallback>
                </Avatar>
                <span className={`text-sm font-medium ${isExpanded ? "" : "hidden"}`}>Account</span>
              </div>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className={`${isExpanded ? "w-full justify-start" : "w-auto justify-center"}`}>
              <LogOut className={`h-4 w-4 ${isExpanded ? "mr-2" : ""}`} />
              <span className={isExpanded ? "" : "hidden"}>Logout</span>
            </Button>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </SidebarComponent>
  )
}
