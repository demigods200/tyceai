"use client";

import React from 'react'
import { useRouter } from "next/navigation";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { Send, Plus, BarChart3, Settings, FileText, LogOut } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

function HomeContent() {
  const deals = [
    {
      title: "App Development",
      deals: 6,
      revenue: "$1M",
      industry: "Banking"
    },
    {
      title: "ERP",
      deals: 10,
      revenue: "$5M",
      industry: "Banking"
    },
    {
      title: "AI POCs",
      deals: 7,
      revenue: "$500K",
      industry: "Industrial"
    }
  ]
  const router = useRouter();
  const supabase = createClientComponentClient();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace("/signin");
  };

  // Add state for sidebar expansion
  const [isExpanded, setIsExpanded] = React.useState(false);

  return (
      <div className="flex h-screen w-screen">
        <Sidebar 
          collapsible="none"
          className={`fixed top-0 left-0 h-full transition-all duration-200 z-50 ${
            isExpanded ? "w-64" : "w-16"
          }`}
          onMouseEnter={() => setIsExpanded(true)}
          onMouseLeave={() => setIsExpanded(false)}
        >
          <SidebarHeader>
            <div className="flex items-center h-14 px-2">
              <img src="/tyce-logo.svg" alt="Tyce Logo" className="h-6 w-6" />
            </div>
          </SidebarHeader>
          <SidebarContent className="pt-0 ml-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Create Project" className={isExpanded ? "" : "justify-center px-2"}>
                  <Plus className="h-4 w-4" />
                  <span className={isExpanded ? "" : "hidden"}>Create Project</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Projects" className={isExpanded ? "" : "justify-center px-2"}>
                  <FileText className="h-4 w-4" />
                  <span className={isExpanded ? "" : "hidden"}>Projects</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Sales Dashboard" className={isExpanded ? "" : "justify-center px-2"}>
                  <BarChart3 className="h-4 w-4" />
                  <span className={isExpanded ? "" : "hidden"}>Sales Dashboard</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Admin Settings" className={isExpanded ? "" : "justify-center px-2"}>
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
                  } h-auto min-h-[40px]`}
                >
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
                  className={`${isExpanded ? "w-full justify-start" : "w-auto justify-center"}`}
                >
                  <LogOut onClick={handleSignOut} className={`h-4 w-4 ${isExpanded ? "mr-2" : ""}`} />
                  <span className={isExpanded ? "" : "hidden"}>Logout</span>
                </Button>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>

        <div className="flex flex-col flex-1 ml-16">
          <nav className="flex items-center h-14 border-b">
            <div className="w-full flex items-center justify-center px-4">
              <h1 className="text-xl font-semibold">New Project</h1>
            </div>
          </nav>

          <main className="flex-1 overflow-auto">
            <div className="max-w-4xl w-full mx-auto p-8">
              <div className="mt-12 text-center">
                <div className="mx-auto max-w-2xl">
                  <h2 className="text-2xl font-semibold">Hi Kim, I'm Tyce, your Sales Partner.</h2>
                  <p className="mt-2 text-xl text-muted-foreground">I'm here to help you sell projects.</p>
                  
                  <h3 className="mt-8 text-lg font-medium">What do you need assistance with today?</h3>
                  
                  <div className="mt-4 flex justify-center gap-4">
                    {['RFP', 'Pricing', 'Marketing', 'Contract'].map((text) => (
                      <Button 
                        key={text}
                        variant="secondary"
                        className="bg-gray-700 text-white hover:bg-gray-600 shadow-md transition-all duration-200 ease-in-out transform hover:scale-105"
                      >
                        {text}
                      </Button>
                    ))}
                  </div>

                  <div className="mt-8">
                    <div className="relative">
                      <Textarea 
                        placeholder="Let me know how I can help you!"
                        className="min-h-[100px] pr-12"
                      />
                      <Button 
                        size="icon"
                        className="absolute bottom-4 right-4"
                      >
                        <Send className="h-4 w-4" />
                        <span className="sr-only">Send message</span>
                      </Button>
                    </div>
                    <div className="mt-2">
                      <Button variant="secondary" className="w-full">
                        <Plus className="mr-2 h-4 w-4" />
                        Add documents (meeting notes, client briefings) to start a new project
                      </Button>
                    </div>
                  </div>

                  <div className="mt-12">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-medium">Top deals this quarter</h3>
                      <Button variant="ghost" size="icon">
                        <span className="sr-only">Expand section</span>
                        <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M4 6L7.5 9L11 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </Button>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {deals.map((deal) => (
                        <Card 
                          key={deal.title} 
                          className="cursor-pointer hover:bg-accent/50 hover:shadow-lg transform hover:scale-[1.02] transition-all duration-200"
                        >
                          <CardContent className="p-4">
                            <h4 className="font-medium">{deal.title}</h4>
                            <div className="mt-2 flex justify-between">
                              <div>
                                <div className="text-2xl font-bold">{deal.deals}</div>
                                <div className="text-sm text-muted-foreground">Deals</div>
                              </div>
                              <div className="text-right">
                                <div className="text-2xl font-bold">{deal.revenue}</div>
                                <div className="text-sm text-muted-foreground">Revenue</div>
                              </div>
                            </div>
                            <div className="mt-4">
                              <span className="rounded-full bg-secondary px-2 py-1 text-xs">
                                {deal.industry}
                              </span>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
  )
}

export default function HomePage() {
  return (
    <SidebarProvider>
      <HomeContent />
    </SidebarProvider>
  );
}