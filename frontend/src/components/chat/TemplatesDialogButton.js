import { useState } from "react"
import Image from "next/image"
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
      className={cn(
        "h-auto p-4 flex flex-col items-center justify-center gap-2",
        isSelected ? "border-2 border-primary bg-primary/10 ring-2 ring-primary/20" : "hover:border-primary/50",
      )}
      onClick={() => onClick(template)}>
      <span className="text-sm text-center font-semibold">{template.name.replace(/\.[^/.]+$/, "")}</span>
    </Button>
  )
}

export function TemplatesDialogButton({ templates, isLoading, onApplyTemplate }) {
  const [selectedCategory, setSelectedCategory] = useState("sows")
  const [selectedTemplate, setSelectedTemplate] = useState(null)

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
        <Button variant="default" size="sm" className="bg-white text-black font-semibold hover:bg-white">
          <Image src="/templates-blue.svg" alt="Select template" width={16} height={16} className="mr-2" />
          Select template
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[900px]">
        <DialogHeader>
          <DialogTitle>Templates</DialogTitle>
          <DialogDescription>Select a template:</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center p-4">
            <Spinner className="h-6 w-6" />
          </div>
        ) : (
          <div className="flex gap-6">
            {/* Categories sidebar */}
            <div className="w-64 border-r pr-4">
              {TEMPLATE_CATEGORIES.map((category) => (
                <Button
                  key={category.id}
                  variant="ghost"
                  className={cn("w-full justify-between mb-1", selectedCategory === category.id && "bg-primary/10")}
                  onClick={() => setSelectedCategory(category.id)}>
                  {category.name}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ))}
            </div>

            {/* Templates grid */}
            <div className="flex-1">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {filteredTemplates.map((template) => (
                  <TemplateCard
                    key={template.path}
                    template={template}
                    isSelected={selectedTemplate?.path === template.path}
                    onClick={setSelectedTemplate}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 mt-4">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button onClick={handleApply} disabled={!selectedTemplate}>
              Apply
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
