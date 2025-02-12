import { useState } from "react"
import Image from "next/image"
import { useFileManager } from "@/hooks/use-file-manager"
import { S3Folder } from "@/services/uploadService"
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

const TEMPLATE_CATEGORIES = [
  { id: "sows", name: "SOWs" },
  { id: "msas", name: "MSAs" },
  { id: "ndas", name: "NDAs" },
  { id: "order-forms", name: "Order Forms" },
  { id: "vendor-agreements", name: "Vendor Agreements" },
  { id: "ma", name: "M&A" },
  { id: "employment-contracts", name: "Employment Contracts" },
]

function TemplateCard({ template, isSelected, onClick }) {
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
      onClick={() => onClick(template)}>
      {template.name.replace(/\.[^/.]+$/, "")}
    </Button>
  )
}

export function TemplatesDialogButton({ onApplyTemplate }) {
  const [selectedCategory, setSelectedCategory] = useState("sows")
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [currentPath, setCurrentPath] = useState([""])
  const { files: templates, isLoading } = useFileManager(S3Folder.TEMPLATES, {
    path: currentPath.join("/"),
  })

  // TODO: Filter templates by category. Right now we just show all templates for every category.
  const filteredTemplates = templates

  const handleApply = () => {
    if (selectedTemplate) {
      onApplyTemplate(selectedTemplate)
    }
  }

  return (
    <Dialog onOpenChange={(open) => !open && setSelectedTemplate(null)}>
      <DialogTrigger asChild>
        <Button variant="default" size="sm" className="bg-transparent text-black font-semibold hover:bg-white">
          <Image src="/templates-blue.svg" alt="Select template" width={16} height={16} className="mr-2" />
          Select template
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[900px]">
        <DialogHeader>
          <DialogTitle className="text-2xl font-semibold">Templates</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center p-4">
            <Spinner className="h-6 w-6" />
          </div>
        ) : (
          <div className="flex gap-6">
            {/* Categories sidebar */}
            <div className="w-64 p-4 rounded-lg border border-gray-200">
              {TEMPLATE_CATEGORIES.map((category) => (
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

            {/* Templates grid */}
            <div className="flex-1 flex flex-col gap-4">
              <DialogDescription>Select a template:</DialogDescription>
              <div className="flex flex-wrap gap-6">
                {filteredTemplates.map(
                  (template) =>
                    template.name &&
                    !template.isFolder && (
                      <TemplateCard
                        key={template.path}
                        template={template}
                        isSelected={selectedTemplate?.path === template.path}
                        onClick={setSelectedTemplate}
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
            <Button variant="primary-outline" size="wide" onClick={handleApply} disabled={!selectedTemplate}>
              Apply
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
