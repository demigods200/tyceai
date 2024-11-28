"use client"

import { useState, useEffect } from 'react'
import FileUpload from "@/components/shared/FileUpload"
import { S3Folder } from "@/services/uploadService"
import KnowledgeBaseFileList from "./KnowledgeBaseFileList"

export default function KnowledgeBaseUploader() {
  const [uploadProgress, setUploadProgress] = useState({})
  const [files, setFiles] = useState([])

  useEffect(() => {
    fetchInitialFiles()
  }, [])

  const fetchInitialFiles = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/s3/list?` + 
        new URLSearchParams({
          folder: S3Folder.KNOWLEDGE_BASE_UPLOADS,
          include_folders: 'false',
          recursive: 'false'
        })
      )
      
      if (!response.ok) throw new Error('Failed to fetch files')
      const data = await response.json()
      
      const sortedFiles = data
        .filter(file => !file.isFolder)
        .sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate))
      
      setFiles(sortedFiles)
    } catch (error) {
      console.error('Error fetching files:', error)
    }
  }

  const handleUploadProgress = (fileName, progress) => {
    setUploadProgress(prev => ({
      ...prev,
      [fileName]: progress
    }))
  }

  const handleUploadComplete = (fileName, fileSize) => {
    // Remove from progress
    setUploadProgress(prev => {
      const newProgress = { ...prev }
      delete newProgress[fileName]
      return newProgress
    })

    // Add to files list
    const newFile = {
      id: `${S3Folder.KNOWLEDGE_BASE_UPLOADS}/${fileName}`,
      name: fileName,
      size: fileSize,
      uploadDate: new Date().toISOString(),
      isFolder: false
    }

    setFiles(prev => [newFile, ...prev])
  }

  return (
    <div className="space-y-6">
      <FileUpload 
        folderType={S3Folder.KNOWLEDGE_BASE_UPLOADS}
        onUploadProgress={handleUploadProgress}
        onUploadComplete={handleUploadComplete}
      />
      <KnowledgeBaseFileList 
        files={files}
        uploadProgress={uploadProgress} 
      />
    </div>
  )
}