"use client"

import { useState } from "react"
import { format } from "date-fns"
import { Download, MoreHorizontal, Pencil, Trash2, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Spinner } from "@/components/ui/spinner"

function formatFileSize(bytes) {
  if (bytes === 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i]
}

export default function FileList({ files, uploadProgress, onDownload, onRename, onDelete, isLoading, onFileSelect }) {
  const [renameDialog, setRenameDialog] = useState({ open: false, file: null, newName: "" })

  const handleRenameSubmit = () => {
    onRename(renameDialog.file, renameDialog.newName)
    setRenameDialog({ open: false, file: null, newName: "" })
  }

  if (isLoading) {
    return (
      <div className="w-full h-[500px] flex items-center justify-center">
        <Spinner size={50} />
      </div>
    )
  }

  if (files.length === 0 && Object.keys(uploadProgress).length === 0) {
    return (
      <div
        onClick={() => document.getElementById("file-upload").click()}
        className="w-full h-[500px] border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50">
        <Upload className="h-12 w-12 text-gray-400 mb-4" />
        <p className="text-gray-500 text-center max-w-sm">
          Upload past project documents to generate contracts for your sales projects.
        </p>
        <p className="text-sm text-gray-400 mt-2">Click or drag and drop files</p>
      </div>
    )
  }

  return (
    <div className="w-full">
      {/* Table Header */}
      <div className="grid grid-cols-[1fr,200px,100px,50px] gap-4 px-4 py-3 border-b text-sm font-medium text-gray-500">
        <div>Name</div>
        <div>Upload Date</div>
        <div>File size</div>
        <div></div>
      </div>

      {/* Upload Progress Items */}
      {Object.entries(uploadProgress).map(([fileName, progress]) => (
        <div key={fileName} className="px-4 py-3 border-b">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>{fileName}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="w-full" />
          </div>
        </div>
      ))}

      {/* File List */}
      {files.map((file) => (
        <div
          key={file.id}
          className="grid grid-cols-[1fr,200px,100px,50px] gap-4 px-4 py-3 border-b hover:bg-gray-100 items-center text-sm">
          <div>{file.name}</div>
          <div>{format(new Date(file.uploadDate), "MMM dd, yyyy")}</div>
          <div>{formatFileSize(file.size)}</div>
          <div className="text-right">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onDownload(file)}>
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onRename(file)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onDelete(file)} className="text-red-600">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      ))}

      <Dialog
        open={renameDialog.open}
        onOpenChange={(open) => !open && setRenameDialog({ open: false, file: null, newName: "" })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename File</DialogTitle>
          </DialogHeader>
          <Input
            value={renameDialog.newName}
            onChange={(e) => setRenameDialog((prev) => ({ ...prev, newName: e.target.value }))}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameDialog({ open: false, file: null, newName: "" })}>
              Cancel
            </Button>
            <Button onClick={handleRenameSubmit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
