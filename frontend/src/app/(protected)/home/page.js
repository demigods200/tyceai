"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { useRouter } from "next/navigation"
import { useState } from "react"
import Image from "next/image"
import { X } from "lucide-react"
import { useIndexedDB } from "@/hooks/use-indexed-db"

export default function HomePage() {
  const router = useRouter()
  const [message, setMessage] = useState("")
  const [attachedFiles, setAttachedFiles] = useState([])
  const { saveFiles } = useIndexedDB()

  const handleFileAttachment = (e) => {
    const files = Array.from(e.target.files)
    setAttachedFiles(prev => [...prev, ...files])
  }

  const handleFileDelete = (fileName) => {
    setAttachedFiles(prev => prev.filter(file => file.name !== fileName))
  }

  const handleSubmit = async (e) => {
    e?.preventDefault()
    if (!message.trim() && attachedFiles.length === 0) return

    try {
      sessionStorage.setItem("initialMessage", message)
      if (attachedFiles.length > 0) {
        await saveFiles(attachedFiles)
      }
      router.push("/chat")
    } catch (error) {
      console.error("Error saving files:", error)
    }
  }

  const handleContractClick = async () => {
    sessionStorage.setItem("initialMessage", "Hi Tyce, I need assistance to contract a project.")
    sessionStorage.setItem("chatType", "contract")
    if (attachedFiles.length > 0) {
      await saveFiles(attachedFiles)
    }
    router.push("/chat")
  }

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
    <main className="flex-1 overflow-auto">
      <div className="max-w-4xl w-full mx-auto p-8">
        <div className="mt-8 text-center">
          <div className="mx-auto max-w-2xl">
            <Image src="/tyce-logo.svg" alt="Tyce" width={100} height={100} className="mx-auto mb-8" />
            <h2 className="text-2xl font-semibold">Hi Lylia, I&apos;m Tyce, your Sales AI Partner.</h2>
            <p className="mt-2 text-2xl font-semibold">I&apos;m here to help you sell projects.</p>

            <div className="mt-6 flex justify-center gap-4">
              {["RFP", "Pricing", "Marketing", "Contract"].map((text) => (
                <Button
                  key={text}
                  variant="secondary"
                  onClick={text === "Contract" ? handleContractClick : undefined}
                  className="bg-gray-700 text-white hover:bg-gray-600 shadow-md transition-all duration-200 ease-in-out transform hover:scale-105">
                  {text}
                </Button>
              ))}
            </div>

            <div className="mt-8">
              <form onSubmit={handleSubmit} className="relative">
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask a question or perform an action on any document"
                  className="min-h-[80px] pr-12 resize-none"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      handleSubmit()
                    }
                  }}
                />
                <Button variant="ghost" type="submit" size="icon" className="absolute top-1 right-1">
                  <Image src="/send.svg" alt="Send" width={16} height={16} />
                  <span className="sr-only">Send message</span>
                </Button>
              </form>
              <div>
                <div className="bg-gray-50 rounded-lg">
                  <label htmlFor="file-upload">
                    <Button
                      variant="secondary"
                      className="w-full h-12 text-[#828282] flex justify-start items-center rounded-t-none border-b border-gray-200"
                      onClick={() => document.getElementById('file-upload').click()}
                    >
                      <Image src="/paperclip.svg" alt="Attach" width={16} height={16} className="mr-2" />
                      Add documents (meeting notes, client briefings) to start a new project
                    </Button>
                  </label>
                  <input
                    id="file-upload"
                    type="file"
                    className="hidden"
                    multiple
                    accept=".docx,.txt,.xlsx,.pdf"
                    onChange={handleFileAttachment}
                  />
                  
                  {attachedFiles.length > 0 && (
                    <div className="p-2">
                      {attachedFiles.map((file, index) => (
                        <div key={file.name}>
                          <div className="flex items-center justify-between p-2">
                            <div className="flex items-center space-x-2">
                              <Image src="/document.svg" alt="Document" width={16} height={16} />
                              <span className="text-sm text-[#828282] font-medium">{file.name}</span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleFileDelete(file.name)}
                              className="text-gray-500 hover:text-gray-900"
                            >
                              <X className="h-4 w-4" />
                              <span className="sr-only">Delete</span>
                            </Button>
                          </div>
                          {index < attachedFiles.length - 1 && (
                            <div className="mx-2 border-b border-gray-200" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-20">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Top deals this quarter</h3>
                <Button variant="ghost" size="icon">
                  <span className="sr-only">Expand section</span>
                  <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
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
                        <span className="rounded-full bg-secondary px-2 py-1 text-xs">{deal.industry}</span>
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
  )
}
