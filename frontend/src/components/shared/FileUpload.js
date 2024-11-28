"use client"

import { useState } from 'react'
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { ALLOWED_FILE_EXTENSIONS, validateFiles } from '@/lib/fileUtils'
import { getPresignedUrls, uploadFileToS3 } from '@/services/uploadService'

export default function FileUpload({ folderType, onUploadProgress, onUploadComplete }) {
  const [uploading, setUploading] = useState(false)
  const { toast } = useToast()

  const handleFileUpload = async (event) => {
    const files = event.target.files
    if (!files.length) return

    const { validFiles, invalidFiles, hasInvalidFiles } = validateFiles(files)

    if (hasInvalidFiles) {
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: "Some files were not uploaded. Please check the allowed file types.",
      })
    }

    if (validFiles.length === 0) return

    setUploading(true)

    try {
      const presignedData = await getPresignedUrls(validFiles, folderType)
      
      const uploadPromises = validFiles.map(async (file, index) => {
        const { presigned_url } = presignedData.urls[index]
        
        await uploadFileToS3(
          presigned_url, 
          file, 
          (progress) => onUploadProgress?.(file.name, progress)
        )
        
        onUploadComplete?.(file.name, file.size)
      })

      await Promise.all(uploadPromises)

      toast({
        title: "Success",
        description: "Files uploaded successfully",
      })
    } catch (error) {
      console.error('Upload error:', error)
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: "There was an error uploading your files.",
      })
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-4">
      <Button
        disabled={uploading}
        onClick={() => document.getElementById('file-upload').click()}
      >
        {uploading ? 'Uploading...' : 'Upload Files'}
      </Button>
      <input
        id="file-upload"
        type="file"
        multiple
        className="hidden"
        onChange={handleFileUpload}
        accept={`.${ALLOWED_FILE_EXTENSIONS.join(',.')}`}
      />
    </div>
  )
} 