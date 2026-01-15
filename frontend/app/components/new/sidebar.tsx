import { useState } from "react"
import useUser from "@/hooks/use-user"
import useWorkspace from "@/hooks/use-workspace"
import { useWorkspaceStore } from "@/stores/workspace-store"
import type { FileListResponse } from "@/types/s3"
import { IconFile, IconFolder, IconList, IconPlus, IconUsers } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router"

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
import TyceDiscreetIcon from "../icons/tyce-discreet"
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar"
import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Separator } from "../ui/separator"

interface ChatListItem {
  id: string
  name: string
  created_at: string
  updated_at: string
}

const ITEMS_PER_PAGE = 7

export default function Sidebar() {
  const user = useUser()
  const { setOpen } = useSidebar()
  const [searchParams] = useSearchParams()
  const [openPopover, setOpenPopover] = useState(false)
  const [displayedDocCount, setDisplayedDocCount] = useState(ITEMS_PER_PAGE)
  const [displayedChatCount, setDisplayedChatCount] = useState(ITEMS_PER_PAGE)
  const [firstName, lastName] = user?.user_metadata?.name?.split(" ") ?? [user?.email?.at(0) ?? "", ""]
  const { openTab } = useWorkspace()
  const navigate = useNavigate()
  const { setCurrentChatId } = useWorkspaceStore()
  const { getWorkspaceUrl } = useWorkspace()
  const location = useLocation()
  const isTendersEnabled = localStorage.getItem("tenders_feature_flag") === "true"
  const isTabularReviewEnabled = localStorage.getItem("tabular_review_feature_flag") === "true"

  const { data: allChats = [], isLoading: isLoadingChats } = useQuery<ChatListItem[]>({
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
    data: documentsResponse = { documents: [], has_more: false },
    isLoading: isLoadingDocuments,
    error: documentsError,
  } = useQuery<FileListResponse>({
    queryKey: ["documents", "list", { sortBy: "last_opened_at", order: "desc", limit: 100 }],
    queryFn: () =>
      apiClient
        .get("kb-document/list", {
          searchParams: {
            sort_by: "last_opened_at",
            order: "desc",
            limit: 100,
            include_folders: false,
            include_pending: true,
          },
        })
        .json<FileListResponse>(),
    enabled: !!user,
    placeholderData: { documents: [], has_more: false },
  })

  const documentsToShow = documentsResponse.documents.slice(0, displayedDocCount)
  const chatsToShow = allChats.slice(0, displayedChatCount)

  const showMoreDocuments = () => {
    setDisplayedDocCount((prevCount) => prevCount + ITEMS_PER_PAGE)
  }

  const showMoreChats = () => {
    setDisplayedChatCount((prevCount) => prevCount + ITEMS_PER_PAGE)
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
      <SidebarHeader className="pb-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              className="group-data-[collapsible=icon]:size-12! [&>svg]:size-[46px] p-0 max-w-min">
              <Link to="/">
                <TyceDiscreetIcon />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="p-0.5 gap-0">
        <SidebarMenu>
          <SidebarGroup className="space-y-2">
            <SidebarMenuItem>
              <Popover open={openPopover} onOpenChange={setOpenPopover}>
                <PopoverTrigger asChild>
                  <SidebarMenuButton
                    className="justify-start h-[42px] group-data-[collapsible=icon]:size-[42px]! [&>svg]:size-[26px] bg-primary text-neutral-50 hover:text-neutral-50! hover:bg-[#0137C1]!"
                    data-testid="new-button-in-sidebar">
                    <IconPlus />
                    New
                  </SidebarMenuButton>
                </PopoverTrigger>
                <PopoverContent className="max-h-min w-52 p-1 rounded-lg" side="right" align="start">
                  <Button
                    data-testid="new-document-button-in-sidebar"
                    variant="ghost"
                    className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                    onClick={() => {
                      openTab({ mode: "editor", forceNewTab: true })
                    }}>
                    <IconFile />
                    Document
                  </Button>
                  <Button
                    data-testid="new-chat-button-in-sidebar"
                    variant="ghost"
                    className="h-12 p-2 [&_svg]:size-6 w-full justify-start"
                    onClick={() => {
                      const link = getWorkspaceUrl({ chatId: null, mode: "chat" })
                      setCurrentChatId(null)
                      navigate(link)
                    }}>
                    <IconMessageSparkle />
                    Chat
                  </Button>
                </PopoverContent>
              </Popover>
            </SidebarMenuItem>

            <SidebarMenuItem id="workspace-sidebar-item">
              <SidebarMenuButton
                className="h-[42px] group-data-[collapsible=icon]:size-[42px]! [&>svg]:size-[26px]"
                isActive={location.pathname === "/workspace"}
                onClick={() => {
                  const link = getWorkspaceUrl()
                  navigate(link)
                }}
                asChild>
                <div>
                  <img src="/workspace.svg" alt="Workspace" className="size-[26px] scale-x-[-1]" />
                  Workspace
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem id="documents-sidebar-item">
              <SidebarMenuButton
                className="h-[42px] group-data-[collapsible=icon]:size-[42px]! [&>svg]:size-[26px]"
                isActive={location.pathname.startsWith("/files") && !location.pathname.startsWith("/files/team-drives")}
                onClick={() => {
                  const lastPath = sessionStorage.getItem("latestDocumentsPath")
                  // If already in "files", go to root
                  if (location.pathname.startsWith("/files") && !location.pathname.startsWith("/files/team-drives")) {
                    navigate("/files")
                  } else if (lastPath && lastPath.trim() !== "" && !lastPath.startsWith("/files/team-drives")) {
                    navigate(lastPath)
                  } else {
                    navigate("/files")
                  }
                }}>
                <IconFolder color="black" />
                My Documents
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem id="team-drives-sidebar-item">
              <SidebarMenuButton
                className="h-[42px] group-data-[collapsible=icon]:size-[42px]! [&>svg]:size-[26px]"
                isActive={location.pathname.startsWith("/files/team-drives")}
                onClick={() => {
                  navigate("/files/team-drives")
                }}>
                <IconUsers color="black" />
                Team Drives
              </SidebarMenuButton>
            </SidebarMenuItem>

            {isTabularReviewEnabled && (
              <SidebarMenuItem id="tabular-review-sidebar-item">
                <SidebarMenuButton
                  className="h-[42px] group-data-[collapsible=icon]:size-[42px]! [&>svg]:size-[26px]"
                  isActive={location.pathname === "/tabular-review"}
                  asChild>
                  <Link to="/tabular-review">
                    <img src="/tabular-review.svg" alt="Tabular Review" className="size-[26px]" />
                    Tabular Review
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}

            {isTendersEnabled && (
              <SidebarMenuItem id="tenders-sidebar-item">
                <SidebarMenuButton
                  className="h-[42px] group-data-[collapsible=icon]:size-[42px]! [&>svg]:size-[26px]"
                  isActive={location.pathname === "/tenders"}
                  asChild>
                  <Link to="/tenders">
                    <IconList color="black" />
                    Tenders
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
          </SidebarGroup>
        </SidebarMenu>

        <Separator className="group-data-[state=collapsed]:hidden" />

        <SidebarGroup className="group-data-[state=collapsed]:hidden">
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
                  <SidebarMenuItem key={doc.id} data-testid={`recent-documents-item`}>
                    <SidebarMenuButton
                      className="text-nowrap h-8"
                      onClick={() => {
                        openTab({ documentId: doc.id, mode: "editor" })
                      }}>
                      <span className="truncate">{doc.name}</span>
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

        <SidebarGroup className="group-data-[state=collapsed]:hidden">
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
                  <SidebarMenuItem key={chat.id} data-testid={`recent-chats-item`}>
                    <SidebarMenuButton
                      className="text-nowrap h-8"
                      onClick={() => {
                        const link = getChatLink(chat.id)
                        navigate(link)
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
              <Link to="/profile">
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
}
