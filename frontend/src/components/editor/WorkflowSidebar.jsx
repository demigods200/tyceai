"use client"

import { cn } from "@/lib/utils"
import { useState } from "react"
import { CheckSquare, Send, Book, ChevronDown, ChevronUp, User, MoreVertical, FileText, ArrowRight } from "lucide-react"

export default function WorkflowSidebar({ isOpen, onClose }) {
  const [openSections, setOpenSections] = useState({
    approvals: false,
    sendToClient: false,
    contractFiles: false,
  })

  const toggleSection = (section) => {
    setOpenSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }))
  }

  return (
    <>
      {/* Backdrop overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <div
        className={cn(
          "fixed top-[30%] right-0 bg-white rounded-tl-2xl rounded-bl-2xl",
          "border-2 border-white backdrop-blur",
          "shadow-[0px_4px_24px_-1px_rgba(0,0,0,0.10),inset_8px_8px_44px_0px_rgba(255,255,255,0.15),inset_20px_24px_64px_0px_rgba(182,199,213,0.20)]",
          "transition-transform duration-300 ease-in-out z-50",
          "w-[400px]",
          isOpen ? "translate-x-0" : "translate-x-full"
        )}>
        <div className="h-full p-4">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold">Contract Flow</h2>
          </div>

          <div className="space-y-4">
            {/* Approvals Section */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div
                  onClick={() => toggleSection('approvals')}
                  className="flex-1 flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <CheckSquare className="w-5 h-5 text-blue-500" />
                    <h3 className="font-medium">Approvals</h3>
                  </div>
                  {openSections.approvals ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
                <button className="p-2 hover:bg-gray-100 rounded-lg">
                  <ArrowRight className="w-5 h-5 text-blue-500" />
                </button>
              </div>

              {openSections.approvals && (
                <div className="ml-3 space-y-2">
                  <div className="flex items-center justify-between p-2">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-gray-500" />
                      <span>Mike Kim</span>
                    </div>
                    <CheckSquare className="w-4 h-4 text-green-500" />
                  </div>
                  <div className="flex items-center justify-between p-2">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-gray-500" />
                      <span className="text-gray-500">Alyssa Kent</span>
                    </div>
                    <CheckSquare className="w-4 h-4 text-gray-300" />
                  </div>
                </div>
              )}
            </div>

            {/* Send to Client Section */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div
                  onClick={() => toggleSection('sendToClient')}
                  className="flex-1 flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Send className="w-5 h-5 text-blue-500" />
                    <h3 className="font-medium">Send to client</h3>
                  </div>
                  {openSections.sendToClient ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
                <button className="p-2 hover:bg-gray-100 rounded-lg">
                  <ArrowRight className="w-5 h-5 text-blue-500" />
                </button>
              </div>

              {openSections.sendToClient && (
                <div className="ml-3 space-y-2">
                  <div className="flex items-center justify-between p-2">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-gray-500" />
                      <span className="text-gray-500">Kyle Smith</span>
                    </div>
                    <CheckSquare className="w-4 h-4 text-gray-300" />
                  </div>
                  <button className="w-full p-2 text-left text-sm hover:bg-gray-50 rounded-lg">
                    + Add Client
                  </button>
                </div>
              )}
            </div>

            {/* Contract Files Section */}
            <div className="space-y-2">
              <div
                onClick={() => toggleSection('contractFiles')}
                className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Book className="w-5 h-5 text-blue-500" />
                  <h3 className="font-medium">Contract Files</h3>
                </div>
                {openSections.contractFiles ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </div>

              {openSections.contractFiles && (
                <div className="ml-3 space-y-2">
                  <div className="flex items-center justify-between p-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-gray-500" />
                      <span>Scotiabank proposal</span>
                    </div>
                    <MoreVertical className="w-4 h-4 text-gray-500" />
                  </div>
                  <div className="flex items-center justify-between p-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-gray-500" />
                      <span>Wells Fargo contract</span>
                    </div>
                    <MoreVertical className="w-4 h-4 text-gray-500" />
                  </div>
                  <div className="flex items-center justify-between p-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-gray-500" />
                      <span>Meeting notes</span>
                    </div>
                    <MoreVertical className="w-4 h-4 text-gray-500" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
