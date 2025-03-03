import { useState } from "react"
import { useFileManager } from "@/hooks/use-file-manager"
import { ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

const FOLDER_CATEGORIES = [
  { id: "sows", name: "SOWs" },
  { id: "msas", name: "MSAs" },
  { id: "ndas", name: "NDAs" },
  { id: "order-forms", name: "Order Forms" },
  { id: "vendor-agreements", name: "Vendor Agreements" },
  { id: "ma", name: "M&A" },
  { id: "employment-contracts", name: "Employment Contracts" },
]

function FileCard({ file, isSelected, onClick }) {
  return (
    <Button
      variant="outline"
      style={{
        boxShadow: "var(--glass-shadow)",
      }}
      className={cn(
        "size-32 items-start justify-start p-4 gap-2 border-white text-wrap text-left",
        isSelected ? "border-2 border-primary bg-primary/10 ring-2 ring-primary/20" : "hover:border-primary/50",
      )}
      onClick={() => onClick(file)}>
      {file.name.replace(/\.[^/.]+$/, "")}
    </Button>
  )
}

export function FileSelectorDialog({ folder, buttonText, onApply }) {
  const [selectedCategory, setSelectedCategory] = useState("sows")
  const [selectedFile, setSelectedFile] = useState(null)
  const { files, isLoading } = useFileManager(folder)

  // TODO: Filter files by category. Right now we just show all files for every category.
  const filteredFiles = files

  const handleApply = () => {
    if (selectedFile) {
      onApply(selectedFile)
    }
  }

  return (
    <Dialog onOpenChange={(open) => !open && setSelectedFile(null)}>
      <DialogTrigger asChild>
        <Button variant="default" size="sm" className="bg-transparent text-black font-semibold hover:bg-white">
          <span className="text-blue-500">@</span>
          {buttonText}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[900px]">
        <DialogHeader>
          <DialogTitle className="text-2xl font-semibold">Files</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center p-4">
            <Spinner className="h-6 w-6" />
          </div>
        ) : (
          <div className="flex gap-6">
            {/* Categories sidebar */}
            <div className="w-64 p-4 rounded-lg border border-gray-200">
              {FOLDER_CATEGORIES.map((category) => (
                <Button
                  key={category.id}
                  variant="ghost"
                  className={cn("w-full justify-between mb-2", selectedCategory === category.id && "bg-primary/10")}
                  onClick={() => setSelectedCategory(category.id)}>
                  {category.name}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ))}
            </div>

            {/* Files grid */}
            <div className="flex-1 flex flex-col gap-4">
              <DialogDescription>Select a file:</DialogDescription>
              <div className="flex flex-wrap gap-6">
                {filteredFiles.map(
                  (file) =>
                    file.name &&
                    !file.isFolder && (
                      <FileCard
                        key={file.path}
                        file={file}
                        isSelected={selectedFile?.path === file.path}
                        onClick={setSelectedFile}
                      />
                    ),
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 mt-4">
          <DialogClose asChild>
            <Button variant="outline" size="wide">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary-outline" size="wide" onClick={handleApply} disabled={!selectedFile}>
              Apply
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
