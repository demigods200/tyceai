"use client"

import React, { useMemo, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEditorStore } from "@/hooks/use-editor-store"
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
import { Skeleton } from "@/components/ui/skeleton"
import apiClient from "@/lib/ky"
import IconMessageSparkle from "../icons/IconMessageSparkle"
import TyceDiscreetIcon from "../shared/tyce-discreet"
import { withSuspense } from "../shared/withSuspense"
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar"
import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Separator } from "../ui/separator"

interface DocumentListItem {
  file_path: string
  file_name: string
  updated_at: string
  created_at: string
  last_opened_at: string
}

interface ListDocumentsResponse {
  documents: DocumentListItem[]
}

interface ChatListItem {
  id: string
  name: string
  created_at: string
  updated_at: string
}

const ITEMS_PER_PAGE = 7

export default withSuspense(function Sidebar() {
  const user = useUser()
  const { setOpen } = useSidebar()
  const searchParams = useSearchParams()
  const [openPopover, setOpenPopover] = useState(false)
  const [displayedDocCount, setDisplayedDocCount] = useState(ITEMS_PER_PAGE)
  const [displayedChatCount, setDisplayedChatCount] = useState(ITEMS_PER_PAGE)
  const [firstName, lastName] = user?.user_metadata?.name?.split(" ") ?? [user?.email?.at(0) ?? "", ""]
  const router = useRouter()
  const editor = useEditorStore(({ editor }) => editor)

  const { data: allChats, isLoading: isLoadingChats } = useQuery<ChatListItem[]>({
    queryKey: ["chat", "list", { limit: 100, sortBy: "created_at", order: "desc" }],
    queryFn: () =>
      apiClient
        .get("chat/", {
          searchParams: {
            limit: 100,
            sortBy: "created_at",
            order: "desc",
          },
        })
        .json<ChatListItem[]>(),
    placeholderData: [],
    enabled: !!user,
  })

  const {
    data: documentsResponse,
    isLoading: isLoadingDocuments,
    error: documentsError,
  } = useQuery<ListDocumentsResponse>({
    queryKey: ["documents", "list", { sortBy: "last_opened_at", order: "desc", limit: 100 }],
    queryFn: () =>
      apiClient
        .get("knowledge-base-document/list", {
          searchParams: {
            sortBy: "last_opened_at",
            order: "desc",
            limit: 100,
          },
        })
        .json<ListDocumentsResponse>(),
    enabled: !!user,
    placeholderData: { documents: [] },
  })

  const documentsToShow = useMemo(
    () => documentsResponse.documents.slice(0, displayedDocCount),
    [documentsResponse?.documents, displayedDocCount],
  )
  const chatsToShow = useMemo(() => allChats.slice(0, displayedChatCount), [allChats, displayedChatCount])

  const showMoreDocuments = () => {
    setDisplayedDocCount((prevCount) => prevCount + ITEMS_PER_PAGE)
  }

  const showMoreChats = () => {
    setDisplayedChatCount((prevCount) => prevCount + ITEMS_PER_PAGE)
  }

  const getDocumentLink = (filePath?: string): string => {
    const params = new URLSearchParams(searchParams.toString())
    if (!params.get("mode")) {
      params.set("mode", "editor")
    } else if (params.get("mode") === "chat") {
      params.set("mode", "both")
    }
    if (filePath) {
      params.set("documentUrl", filePath)
    } else {
      params.delete("documentUrl")
    }
    return `/workspace?${params.toString()}`
  }

  const getChatLink = (chatId?: string): string => {
    const params = new URLSearchParams(searchParams.toString())
    if (!params.get("mode")) {
      params.set("mode", "chat")
    } else if (params.get("mode") === "editor") {
      params.set("mode", "both")
    }
    if (chatId) {
      params.set("chatId", chatId)
    } else {
      params.delete("chatId")
    }
    return `/workspace?${params.toString()}`
  }

  return (
    <SidebarComponent
      className="z-50"
      collapsible="icon"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        setOpen(false)
        setOpenPopover(false)
      }}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="group-data-[collapsible=icon]:size-12! [&>svg]:size-[42px]">
              <Link href="/">
                <TyceDiscreetIcon />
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
                  <SidebarMenuButton className="justify-start h-10 my-1 group-data-[collapsible=icon]:size-10! [&>svg]:size-6 bg-primary text-neutral-50 hover:text-neutral-50! hover:bg-[#0137C1]!">
                    <IconPlus />
                    New
                  </SidebarMenuButton>
                </PopoverTrigger>
                <PopoverContent className="max-h-min w-52 p-1 rounded-lg" side="right" align="start">
                  <Button
                    variant="ghost"
                    className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                    onClick={() => {
                      const link = getDocumentLink()
                      if (editor) {
                        editor.commands.setContent("")
                      }
                      router.push(link)
                    }}>
                    <IconFile />
                    Draft a Document
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                    onClick={() => {
                      const link = getChatLink()
                      router.push(link)
                    }}>
                    <IconMessageSparkle />
                    Chat
                  </Button>
                </PopoverContent>
              </Popover>
            </SidebarMenuItem>

            <SidebarMenuItem id="files-sidebar-item">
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
              {isLoadingDocuments &&
                Array.from({ length: 3 }).map((_, idx) => (
                  <SidebarMenuItem key={`skel-${idx}`}>
                    <Skeleton className="h-8 w-full" />
                  </SidebarMenuItem>
                ))}

              {!isLoadingDocuments && documentsError && (
                <SidebarMenuItem>
                  <span className="text-xs px-3 py-2">Failed to load docs</span>
                </SidebarMenuItem>
              )}

              {!isLoadingDocuments &&
                !documentsError &&
                documentsToShow.map((doc) => (
                  <SidebarMenuItem key={doc.file_path}>
                    <SidebarMenuButton
                      className="text-nowrap h-8"
                      onClick={() => {
                        const link = getDocumentLink(doc.file_path)
                        router.push(link)
                      }}>
                      {doc.file_name.replace(".json", "")}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}

              {!isLoadingDocuments && !documentsError && displayedDocCount < documentsResponse.documents.length && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-8 font-medium text-primary hover:text-blue-700 text-nowrap"
                    onClick={showMoreDocuments}>
                    See More
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}

              {!isLoadingDocuments && !documentsError && documentsResponse.documents.length === 0 && (
                <SidebarMenuItem>
                  <span className="text-xs text-muted-foreground px-3 py-2 text-nowrap">No recent documents</span>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <Separator className="group-data-[state=collapsed]:hidden overflow-clip" />

        <SidebarGroup className="group-data-[state=collapsed]:hidden overflow-clip">
          <SidebarGroupLabel className="text-nowrap">Recent Chats</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {isLoadingChats &&
                Array.from({ length: 3 }).map((_, idx) => (
                  <SidebarMenuItem key={`chat-skel-${idx}`}>
                    <Skeleton className="h-8 w-full" />
                  </SidebarMenuItem>
                ))}

              {!isLoadingChats &&
                chatsToShow.map((chat) => (
                  <SidebarMenuItem key={chat.id}>
                    <SidebarMenuButton
                      className="text-nowrap h-8"
                      onClick={() => {
                        const link = getChatLink(chat.id)
                        router.push(link)
                      }}>
                      <span className="truncate">{chat.name || "Untitled Chat"}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}

              {!isLoadingChats && displayedChatCount < allChats.length && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-8 font-medium text-primary hover:text-blue-700 text-nowrap"
                    onClick={showMoreChats}>
                    See More
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}

              {!isLoadingChats && allChats.length === 0 && (
                <SidebarMenuItem>
                  <span className="text-xs text-muted-foreground px-3 py-2 text-nowrap">No recent chats</span>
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
                <Avatar className="size-10 rounded-full">
                  <AvatarImage src={user?.user_metadata?.picture} />
                  <AvatarFallback className="rounded-lg capitalize bg-[#C8E3FF]">
                    {firstName?.[0]}
                    {lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{user?.user_metadata?.name ?? user?.email}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {Boolean(user?.user_metadata?.name) && user?.email}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </SidebarComponent>
  )
})
