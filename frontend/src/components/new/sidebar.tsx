"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useUser from "@/hooks/use-user"
import { IconFile, IconFolder, IconMessage2Search, IconPlus } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import apiClient from "@/lib/ky"
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar"
import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Separator } from "../ui/separator"

export default function Sidebar() {
  const user = useUser()
  const { setOpen } = useSidebar()
  const [openPopover, setOpenPopover] = useState(false)
  const [chatLimit, setChatLimit] = useState(5)
  const { data: chats } = useQuery({
    queryKey: ["chat", "list"],
    queryFn: () => apiClient.get("chat").json<{ id: string; name: string }[]>(),
    placeholderData: [],
  })

  const [firstName, lastName] = user?.user_metadata?.name?.split(" ") ?? ["", ""]
  const router = useRouter()
  const searchParams = useSearchParams()

  return (
    <SidebarComponent
      collapsible="icon"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        setOpen(false)
        setOpenPopover(false)
      }}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="h-12 group-data-[collapsible=icon]:size-12! [&>svg]:size-5">
              <Link href="/">
                <Image src="/tyce-logo.svg" alt="Tyce Logo" width={30} height={30} className="cursor-pointer" />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <Separator />

      <SidebarContent>
        <SidebarMenu>
          <SidebarGroup className="space-y-2">
            <SidebarMenuItem>
              <Popover open={openPopover} onOpenChange={setOpenPopover}>
                <PopoverTrigger asChild>
                  <SidebarMenuButton className="h-10 my-1 group-data-[collapsible=icon]:size-10! [&>svg]:size-6 hover:bg-neutral-900/90 hover:text-neutral-50 bg-primary text-neutral-50">
                    <IconPlus />
                    New
                  </SidebarMenuButton>
                </PopoverTrigger>
                <PopoverContent className="max-h-min w-52 p-0 rounded-lg" side="right" align="start">
                  <Button variant="ghost" className="h-12 px-2 [&_svg]:size-5 w-full justify-start">
                    <IconFile />
                    Draft a Document
                  </Button>
                  <Button variant="ghost" className="h-12 px-2 [&_svg]:size-5 w-full justify-start">
                    <IconMessage2Search />
                    Chat
                  </Button>
                </PopoverContent>
              </Popover>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton className="h-10 my-1 group-data-[collapsible=icon]:size-10! [&>svg]:size-6" asChild>
                <Link href="/files">
                  <IconFolder />
                  Files
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarGroup>
        </SidebarMenu>

        <Separator className="group-data-[state=collapsed]:hidden overflow-clip" />

        <SidebarGroup className="group-data-[state=collapsed]:hidden overflow-clip">
          <SidebarGroupLabel className="text-nowrap">Recent Documents</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {Array.from({ length: 5 }).map((_, idx) => (
                <SidebarMenuItem key={idx}>
                  <SidebarMenuButton className="text-nowrap">Foo</SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <SidebarMenuItem>
                <SidebarMenuButton>See All</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <Separator className="group-data-[state=collapsed]:hidden overflow-clip" />

        <SidebarGroup className="group-data-[state=collapsed]:hidden overflow-clip">
          <SidebarGroupLabel className="text-nowrap">Recent Chats</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {chats.slice(0, chatLimit).map((chat) => (
                <SidebarMenuItem key={chat.id}>
                  <SidebarMenuButton
                    className="text-nowrap"
                    onClick={() => {
                      const params = new URLSearchParams(searchParams.toString())
                      params.set("chatId", chat.id)
                      router.push("/chat?" + params.toString())
                    }}>
                    {chat.name || "Untitled Chat"}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {chatLimit < chats.length && (
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={() => setChatLimit(chats.length)}>See All</SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <Separator />

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              asChild
              className="h-10 my-1 group-data-[collapsible=icon]:size-10! data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
              <Link href="/profile">
                <Avatar className="size-7 rounded-full">
                  <AvatarImage src={user?.user_metadata?.picture} />
                  <AvatarFallback className="rounded-lg">
                    {firstName[0]}
                    {lastName[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{user?.user_metadata?.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </SidebarComponent>
  )
}
