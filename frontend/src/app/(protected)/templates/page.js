"use client"

import { useEffect, useState } from 'react'
import Sidebar from "@/components/layout/Sidebar"
import { useToast } from "@/hooks/use-toast"
import { S3Folder } from "@/services/uploadService"


export default function Templates() {
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const queryParams = new URLSearchParams({
          folder: S3Folder.TEMPLATES,
          include_folders: "false",
          recursive: "false"
        });
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/s3/list?${queryParams.toString()}`);
        if (!response.ok) throw new Error('Failed to fetch templates')
        const data = await response.json()
        console.log("templates", data)
        setTemplates(data)
      } catch (error) {
        console.error('Error fetching templates:', error)
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load templates",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchTemplates()
  }, [toast])

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 p-8 ml-16">
        <div className="max-w-4xl mx-auto">          
          {loading ? (
            <div>Loading templates...</div>
          ) : (
            <div className="space-y-4">
              {templates.map((template) => (
                <div 
                  key={template.id} 
                  className="p-4 border rounded-lg flex justify-between items-center"
                >
                  <div>
                    <h3 className="font-medium">{template.name}</h3>
                    <p className="text-sm text-gray-500">
                      Uploaded: {new Date(template.uploadDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
} 