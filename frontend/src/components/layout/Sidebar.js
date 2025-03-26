"use client"

import React, { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useToast } from "@/hooks/use-toast"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import clsx from "clsx"
import { ChevronDown, SettingsIcon } from "lucide-react"
import { BookOpenIcon, ChatBubbleRoundIcon, LogoutIcon, PlusIcon } from "metal-icons/24/outline"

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
import { apiClient } from "@/lib/http"

export default function Sidebar() {
  const router = useRouter()
  const supabase = createClientComponentClient()
  const { toast } = useToast()
  const { setOpen } = useSidebar()
  const pathname = usePathname()
  const [chats, setChats] = useState([])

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

  useEffect(() => {
    apiClient.get("chat").then((response) => setChats(response.data))
  }, [])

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
          <SidebarGroup className="space-y-2">
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className={clsx(
                  "h-10 my-1 group-data-[collapsible=icon]:!size-10 [&>svg]:size-6",
                  pathname === "/home" && "font-bold",
                )}>
                <Link href="/home">
                  <PlusIcon />
                  <span>Create Project</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <Collapsible className="group/collapsible" defaultOpen={false}>
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton className="h-10 my-1 group-data-[collapsible=icon]:!size-10 [&>svg]:size-6">
                    <ChatBubbleRoundIcon />
                    Chats
                    <ChevronDown className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-180" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {chats.map((chat) => (
                      <SidebarMenuSubItem key={chat.id}>
                        <SidebarMenuSubButton asChild>
                          <Link href={`/chat-editor?chatId=${chat.id}&isEditorVisible=false`}>
                            <span className="truncate text-ellipsis">{chat.name || "Untitled Chat"}</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>

            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className={clsx(
                  "h-10 my-1 group-data-[collapsible=icon]:!size-10 [&>svg]:size-6",
                  pathname === "/knowledge-base" && "font-bold",
                )}>
                <Link href="/knowledge-base">
                  <BookOpenIcon />
                  <span>Knowledge Base</span>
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
          <SidebarMenuButton asChild className="h-10 my-1 group-data-[collapsible=icon]:!size-10 [&>svg]:size-6">
            <Link href="/settings">
              <SettingsIcon />
              <span>Settings</span>
            </Link>
          </SidebarMenuButton>

          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-10 group-data-[collapsible=icon]:!size-10 [&>svg]:size-6"
              onClick={handleSignOut}>
              <LogoutIcon />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </SidebarComponent>
  )
}
