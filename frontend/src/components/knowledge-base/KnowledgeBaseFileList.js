"use client"

import { formatDistanceToNow } from 'date-fns'
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"

export default function KnowledgeBaseFileList({ files, uploadProgress }) {
  return (
    <ScrollArea className="h-[500px] w-full rounded-md border p-4">
      <div className="space-y-4">
        {/* Show files being uploaded */}
        {Object.entries(uploadProgress).map(([fileName, progress]) => (
          <div key={fileName} className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>{fileName}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="w-full" />
          </div>
        ))}
        
        {/* Show existing files */}
        {files.map((file) => (
          <div 
            key={file.id} 
            className="flex justify-between items-center p-3 rounded-lg border hover:bg-gray-50"
          >
            <div className="flex flex-col">
              <span className="text-sm font-medium">{file.name}</span>
              <span className="text-xs text-gray-400">
                {(file.size / 1024).toFixed(1)} KB
              </span>
            </div>
            <span className="text-sm text-gray-500">
              {formatDistanceToNow(new Date(file.uploadDate), { addSuffix: true })}
            </span>
          </div>
        ))}
      </div>
    </ScrollArea>
  )
}