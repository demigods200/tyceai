"use client"

import React from "react"
import { Send, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import Sidebar from "@/components/layout/Sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function HomePage() {
  const deals = [
    {
      title: "App Development",
      deals: 6,
      revenue: "$1M",
      industry: "Banking",
    },
    {
      title: "ERP",
      deals: 10,
      revenue: "$5M",
      industry: "Banking",
    },
    {
      title: "AI POCs",
      deals: 7,
      revenue: "$500K",
      industry: "Industrial",
    },
  ]

  return (
    <SidebarProvider>
      <div className="flex h-screen w-screen">
        <Sidebar />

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
                  <h2 className="text-2xl font-semibold">
                    Hi Kim, I&apos;m Tyce, your Sales Partner.
                  </h2>
                  <p className="mt-2 text-xl text-muted-foreground">
                    I&apos;m here to help you sell projects.
                  </p>

                  <h3 className="mt-8 text-lg font-medium">
                    What do you need assistance with today?
                  </h3>

                  <div className="mt-4 flex justify-center gap-4">
                    {["RFP", "Pricing", "Marketing", "Contract"].map((text) => (
                      <Button
                        key={text}
                        variant="secondary"
                        className="bg-gray-700 text-white hover:bg-gray-600 shadow-md transition-all duration-200 ease-in-out transform hover:scale-105">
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
                      <Button size="icon" className="absolute bottom-4 right-4">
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
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 15 15"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg">
                          <path
                            d="M4 6L7.5 9L11 6"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </Button>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {deals.map((deal) => (
                        <Card
                          key={deal.title}
                          className="cursor-pointer hover:bg-accent/50 hover:shadow-lg transform hover:scale-[1.02] transition-all duration-200">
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
    </SidebarProvider>
  )
}
