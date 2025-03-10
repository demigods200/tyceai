"use client"

import { useState } from "react"
import { useFileManager } from "@/hooks/use-file-manager"
import { useDropzone } from "react-dropzone"

import FileList from "@/components/file-manager/FileList"
import FileNavigationSidebar from "@/components/file-manager/FileNavigationSidebar"
import UploadProgress from "@/components/file-manager/UploadProgress"
import FileManagerHeader from "../file-manager/FileManagerHeader"

export default function FileManager({ preProcessFile, onUploadFile, onDeleteFile, onFileSelect }) {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [currentPath, setCurrentPath] = useState(["documents"])
  const {
    files,
    folderTree,
    resetFileProgress,
    createFolder,
    uploadProgress,
    handleFileUpload,
    handleDelete,
    handleDownload,
    isLoading,
  } = useFileManager({
    path: currentPath,
    onUploadFile,
    preProcessFile,
    onDeleteFile,
  })

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    noClick: true,
    onDrop(files) {
      handleFileUpload(files, currentPath)
    },
  })

  return (
    <div className="flex flex-col">
      <FileManagerHeader currentPath={currentPath} onFileUpload={handleFileUpload} onCreateFolder={createFolder} />
      <div className="flex gap-4 select-none cursor-default h-full">
        <FileNavigationSidebar
          currentPath={currentPath}
          folderTree={folderTree}
          onPathChange={setCurrentPath}
          onCreateFolder={createFolder}
          onFileUpload={handleFileUpload}
        />
        <FileList
          currentPath={currentPath}
          files={files}
          selectedFiles={selectedFiles}
          isLoading={isLoading}
          onPathChange={setCurrentPath}
          onFileSelect={onFileSelect}
          onSelectionChange={setSelectedFiles}
          onDelete={handleDelete}
          onDownload={handleDownload}
          dropzoneProps={{ getRootProps, getInputProps, isDragActive }}
        />
        <UploadProgress uploadProgress={uploadProgress} onReset={resetFileProgress} />
      </div>
    </div>
  )
}
